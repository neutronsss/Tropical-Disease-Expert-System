from __future__ import annotations

import os
import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET
from dataclasses import dataclass, field
from pathlib import Path
from typing import Mapping, Sequence

OWL_NS = "http://www.w3.org/2002/07/owl#"
RDF_NS = "http://www.w3.org/1999/02/22-rdf-syntax-ns#"
XSD_NS = "http://www.w3.org/2001/XMLSchema#"

DISEASE_CLASS_OVERRIDES: dict[str, str] = {
    "TerindikasiSnakebite": "SnakebiteEnvenoming",
}

RISK_CLASS_LABELS: dict[str, str] = {
    "RisikoTinggiMusimHujan": "Risiko Tinggi Musim Hujan",
    "RisikoTinggiMusimKemarau": "Risiko Tinggi Musim Kemarau",
}


@dataclass(frozen=True)
class PelletInferenceResult:
    available: bool
    engine: str
    inferred_classes: list[str] = field(default_factory=list)
    inferred_diseases: list[str] = field(default_factory=list)
    emergency_triaged: bool = False
    risk_status: list[str] = field(default_factory=list)


def _find_pellet_classpath() -> str | None:
    custom = os.getenv("PELLET_CLASSPATH")
    if custom:
        return custom
    try:
        import owlready2  # type: ignore

        pellet_dir = Path(owlready2.__file__).resolve().parent / "pellet"
        if pellet_dir.is_dir() and any(pellet_dir.glob("pellet-*.jar")):
            return str(pellet_dir / "*")
    except Exception:
        return None
    return None


def _map_disease_class(class_name: str, known_diseases: set[str]) -> str | None:
    if class_name in DISEASE_CLASS_OVERRIDES:
        mapped = DISEASE_CLASS_OVERRIDES[class_name]
        return mapped if mapped in known_diseases else None
    if class_name.startswith("Terindikasi"):
        candidate = class_name[len("Terindikasi") :]
        if candidate in known_diseases:
            return candidate
    return None


def _build_temp_ontology(
    ontology_path: Path,
    symptoms: Sequence[str],
    danger_signs: Sequence[str],
    symptom_onset_days: Mapping[str, int],
    environment: str | None,
    season: str | None,
) -> tuple[Path, str]:
    ET.register_namespace("", OWL_NS)
    tree = ET.parse(ontology_path)
    root = tree.getroot()
    onto_iri = root.attrib.get("ontologyIRI") or ""
    patient_iri = onto_iri + "#ConsultPatientTemp"

    decl = ET.SubElement(root, f"{{{OWL_NS}}}Declaration")
    ET.SubElement(decl, f"{{{OWL_NS}}}NamedIndividual", {"IRI": patient_iri})

    ca = ET.SubElement(root, f"{{{OWL_NS}}}ClassAssertion")
    ET.SubElement(ca, f"{{{OWL_NS}}}Class", {"IRI": onto_iri + "#KasusPasien"})
    ET.SubElement(ca, f"{{{OWL_NS}}}NamedIndividual", {"IRI": patient_iri})

    def add_obj(prop: str, target: str) -> None:
        opa = ET.SubElement(root, f"{{{OWL_NS}}}ObjectPropertyAssertion")
        ET.SubElement(opa, f"{{{OWL_NS}}}ObjectProperty", {"IRI": onto_iri + "#" + prop})
        ET.SubElement(opa, f"{{{OWL_NS}}}NamedIndividual", {"IRI": patient_iri})
        ET.SubElement(opa, f"{{{OWL_NS}}}NamedIndividual", {"IRI": onto_iri + "#" + target})

    for symptom in symptoms:
        add_obj("mengalamiGejala", symptom)
    for sign in danger_signs:
        add_obj("memilikiTandaBahaya", sign)
    if environment:
        add_obj("punyaKontakLingkungan", environment)
    if season:
        add_obj("sedangMusim", season)

    for day in sorted({int(v) for v in symptom_onset_days.values() if int(v) >= 1}):
        dpa = ET.SubElement(root, f"{{{OWL_NS}}}DataPropertyAssertion")
        ET.SubElement(dpa, f"{{{OWL_NS}}}DataProperty", {"IRI": onto_iri + "#hariKePasien"})
        ET.SubElement(dpa, f"{{{OWL_NS}}}NamedIndividual", {"IRI": patient_iri})
        lit = ET.SubElement(
            dpa, f"{{{OWL_NS}}}Literal", {"datatypeIRI": XSD_NS + "integer"}
        )
        lit.text = str(day)

    with tempfile.NamedTemporaryFile(suffix=".owx", delete=False) as tf:
        temp_path = Path(tf.name)
    tree.write(temp_path, encoding="utf-8", xml_declaration=True)
    return temp_path, patient_iri


def run_pellet_consultation(
    ontology_path: Path,
    known_diseases: set[str],
    symptoms: Sequence[str],
    danger_signs: Sequence[str],
    symptom_onset_days: Mapping[str, int],
    environment: str | None,
    season: str | None,
    timeout_seconds: int = 30,
) -> PelletInferenceResult:
    if os.getenv("TANYA_TROPIS_DISABLE_PELLET") == "1":
        return PelletInferenceResult(available=False, engine="Python Fallback")

    classpath = _find_pellet_classpath()
    if not classpath or not shutil.which("java") or not ontology_path.is_file():
        return PelletInferenceResult(available=False, engine="Python Fallback")

    temp_path: Path | None = None
    try:
        temp_path, patient_iri = _build_temp_ontology(
            ontology_path=ontology_path,
            symptoms=symptoms,
            danger_signs=danger_signs,
            symptom_onset_days=symptom_onset_days,
            environment=environment,
            season=season,
        )
        proc = subprocess.run(
            [
                "java",
                "-Xmx1024m",
                "-cp",
                classpath,
                "pellet.Pellet",
                "extract",
                "-s",
                "ClassAssertion",
                "--loader",
                "OWLAPI",
                str(temp_path),
            ],
            capture_output=True,
            text=True,
            timeout=timeout_seconds,
        )
        if proc.returncode != 0 or not proc.stdout.strip():
            return PelletInferenceResult(available=False, engine="Python Fallback")

        rdf_root = ET.fromstring(proc.stdout)
        inferred_classes: list[str] = []
        about_attr = f"{{{RDF_NS}}}about"
        resource_attr = f"{{{RDF_NS}}}resource"
        for desc in rdf_root.findall(f"{{{RDF_NS}}}Description"):
            if desc.attrib.get(about_attr) == patient_iri:
                for type_el in desc.findall(f"{{{RDF_NS}}}type"):
                    res = type_el.attrib.get(resource_attr, "")
                    if "#" in res:
                        cls_name = res.rsplit("#", 1)[1]
                        if cls_name not in inferred_classes:
                            inferred_classes.append(cls_name)

        inferred_diseases: list[str] = []
        risk_status: list[str] = []
        for cls_name in inferred_classes:
            disease = _map_disease_class(cls_name, known_diseases)
            if disease and disease not in inferred_diseases:
                inferred_diseases.append(disease)
            if cls_name in RISK_CLASS_LABELS:
                label = RISK_CLASS_LABELS[cls_name]
                if label not in risk_status:
                    risk_status.append(label)

        return PelletInferenceResult(
            available=True,
            engine="Pellet 2.3.1 (SWRL + ALCROIQ(D))",
            inferred_classes=sorted(inferred_classes),
            inferred_diseases=sorted(inferred_diseases),
            emergency_triaged="TriaseDarurat" in inferred_classes,
            risk_status=risk_status,
        )
    except Exception:
        return PelletInferenceResult(available=False, engine="Python Fallback")
    finally:
        if temp_path is not None:
            temp_path.unlink(missing_ok=True)
