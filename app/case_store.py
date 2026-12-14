from __future__ import annotations

import json
import os
import sqlite3
import tempfile
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Sequence

OWL_NS = "http://www.w3.org/2002/07/owl#"
XSD_NS = "http://www.w3.org/2001/XMLSchema#"
NS = {"owl": OWL_NS}


class CaseStoreError(RuntimeError):
    """Raised when a consultation cannot be persisted as an ontology individual."""


class ConsultationCaseStore:
    def __init__(self, database_path: Path | str, ontology_path: Path | str) -> None:
        self.database_path = Path(database_path)
        self.ontology_path = Path(ontology_path)
        self.ontology_export_path = self.database_path.with_suffix(".owx")

    def save_case(
        self,
        case_id: str,
        name: str,
        symptoms: Sequence[str],
        suspected_diseases: Sequence[str],
        environment: str | None,
        season: str | None,
        travel_history: str | None = None,
    ) -> None:
        self.database_path.parent.mkdir(parents=True, exist_ok=True)
        connection: sqlite3.Connection | None = None
        temporary_path: Path | None = None
        try:
            connection = sqlite3.connect(self.database_path, timeout=30)
            connection.execute("BEGIN IMMEDIATE")
            connection.execute(
                """
                CREATE TABLE IF NOT EXISTS consultation_cases (
                    case_id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    symptoms_json TEXT NOT NULL,
                    suspected_diseases_json TEXT NOT NULL,
                    environment TEXT,
                    season TEXT
                )
                """
            )
            connection.execute(
                """
                INSERT INTO consultation_cases
                    (
                        case_id, name, symptoms_json, suspected_diseases_json,
                        environment, season
                    )
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    case_id,
                    name,
                    json.dumps(list(symptoms), ensure_ascii=False),
                    json.dumps(list(suspected_diseases), ensure_ascii=False),
                    environment,
                    season,
                ),
            )
            cases = connection.execute(
                """
                SELECT
                    case_id, name, symptoms_json, suspected_diseases_json,
                    environment, season
                FROM consultation_cases ORDER BY case_id
                """
            ).fetchall()
            temporary_path = self._write_ontology(cases)
            os.replace(temporary_path, self.ontology_export_path)
            temporary_path = None
            connection.commit()
        except (OSError, sqlite3.Error, ET.ParseError, KeyError) as exc:
            if connection is not None:
                connection.rollback()
            raise CaseStoreError(
                "Konsultasi tidak dapat disimpan ke berkas ontologi."
            ) from exc
        finally:
            if temporary_path is not None:
                temporary_path.unlink(missing_ok=True)
            if connection is not None:
                connection.close()

    def _write_ontology(
        self,
        cases: list[tuple[str, str, str, str, str | None, str | None]],
    ) -> Path:
        root = ET.parse(self.ontology_path).getroot()
        ontology_iri = root.attrib.get("ontologyIRI")
        if not ontology_iri:
            raise CaseStoreError("Ontologi sumber tidak memiliki ontologyIRI.")

        ET.register_namespace("", OWL_NS)
        self._declaration(root, "DataProperty", "namaPasien", ontology_iri)
        self._declaration(root, "ObjectProperty", "dugaanPenyakit", ontology_iri)
        name_domain = ET.SubElement(root, f"{{{OWL_NS}}}DataPropertyDomain")
        ET.SubElement(
            name_domain,
            f"{{{OWL_NS}}}DataProperty",
            {"IRI": ontology_iri + "#namaPasien"},
        )
        ET.SubElement(
            name_domain,
            f"{{{OWL_NS}}}Class",
            {"IRI": ontology_iri + "#KasusPasien"},
        )
        name_range = ET.SubElement(root, f"{{{OWL_NS}}}DataPropertyRange")
        ET.SubElement(
            name_range,
            f"{{{OWL_NS}}}DataProperty",
            {"IRI": ontology_iri + "#namaPasien"},
        )
        ET.SubElement(
            name_range,
            f"{{{OWL_NS}}}Datatype",
            {"abbreviatedIRI": "xsd:string"},
        )
        disease_domain = ET.SubElement(root, f"{{{OWL_NS}}}ObjectPropertyDomain")
        ET.SubElement(
            disease_domain,
            f"{{{OWL_NS}}}ObjectProperty",
            {"IRI": ontology_iri + "#dugaanPenyakit"},
        )
        ET.SubElement(
            disease_domain,
            f"{{{OWL_NS}}}Class",
            {"IRI": ontology_iri + "#KasusPasien"},
        )
        disease_range = ET.SubElement(root, f"{{{OWL_NS}}}ObjectPropertyRange")
        ET.SubElement(
            disease_range,
            f"{{{OWL_NS}}}ObjectProperty",
            {"IRI": ontology_iri + "#dugaanPenyakit"},
        )
        ET.SubElement(
            disease_range,
            f"{{{OWL_NS}}}Class",
            {"IRI": ontology_iri + "#Penyakit"},
        )
        for case_id, name, symptoms_json, diseases_json, environment, season in cases:
            individual = ontology_iri + "#" + case_id
            self._declaration(root, "NamedIndividual", case_id, ontology_iri)
            self._assertion(
                root,
                "ClassAssertion",
                "Class",
                "KasusPasien",
                individual,
                ontology_iri,
            )
            self._data_assertion(root, "namaPasien", individual, name, ontology_iri)
            for symptom in json.loads(symptoms_json):
                self._object_assertion(
                    root,
                    "mengalamiGejala",
                    individual,
                    ontology_iri + "#" + symptom,
                    ontology_iri,
                )
            for disease in json.loads(diseases_json):
                self._object_assertion(
                    root,
                    "dugaanPenyakit",
                    individual,
                    ontology_iri + "#" + disease,
                    ontology_iri,
                )
            if environment:
                self._object_assertion(
                    root,
                    "punyaKontakLingkungan",
                    individual,
                    ontology_iri + "#" + environment,
                    ontology_iri,
                )
            if season:
                self._object_assertion(
                    root,
                    "sedangMusim",
                    individual,
                    ontology_iri + "#" + season,
                    ontology_iri,
                )

        self.ontology_export_path.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(
            mode="wb",
            suffix=".owx",
            prefix="consultation-cases-",
            dir=self.ontology_export_path.parent,
            delete=False,
        ) as temporary_file:
            temporary_path = Path(temporary_file.name)
        ET.ElementTree(root).write(
            temporary_path,
            encoding="utf-8",
            xml_declaration=True,
        )
        return temporary_path

    @staticmethod
    def _declaration(
        root: ET.Element,
        entity_type: str,
        identifier: str,
        ontology_iri: str,
    ) -> None:
        declaration = ET.SubElement(root, f"{{{OWL_NS}}}Declaration")
        ET.SubElement(
            declaration,
            f"{{{OWL_NS}}}{entity_type}",
            {"IRI": ontology_iri + "#" + identifier},
        )

    @staticmethod
    def _assertion(
        root: ET.Element,
        assertion_type: str,
        entity_type: str,
        entity_id: str,
        individual_iri: str,
        ontology_iri: str,
    ) -> None:
        assertion = ET.SubElement(root, f"{{{OWL_NS}}}{assertion_type}")
        ET.SubElement(
            assertion,
            f"{{{OWL_NS}}}{entity_type}",
            {"IRI": ontology_iri + "#" + entity_id},
        )
        ET.SubElement(
            assertion,
            f"{{{OWL_NS}}}NamedIndividual",
            {"IRI": individual_iri},
        )

    @staticmethod
    def _data_assertion(
        root: ET.Element,
        property_id: str,
        individual_iri: str,
        value: str,
        ontology_iri: str,
    ) -> None:
        assertion = ET.SubElement(root, f"{{{OWL_NS}}}DataPropertyAssertion")
        ET.SubElement(
            assertion,
            f"{{{OWL_NS}}}DataProperty",
            {"IRI": ontology_iri + "#" + property_id},
        )
        ET.SubElement(
            assertion,
            f"{{{OWL_NS}}}NamedIndividual",
            {"IRI": individual_iri},
        )
        ET.SubElement(
            assertion,
            f"{{{OWL_NS}}}Literal",
            {"datatypeIRI": XSD_NS + "string"},
        ).text = value

    @staticmethod
    def _object_assertion(
        root: ET.Element,
        property_id: str,
        subject_iri: str,
        object_iri: str,
        ontology_iri: str,
    ) -> None:
        assertion = ET.SubElement(root, f"{{{OWL_NS}}}ObjectPropertyAssertion")
        ET.SubElement(
            assertion,
            f"{{{OWL_NS}}}ObjectProperty",
            {"IRI": ontology_iri + "#" + property_id},
        )
        ET.SubElement(
            assertion,
            f"{{{OWL_NS}}}NamedIndividual",
            {"IRI": subject_iri},
        )
        ET.SubElement(
            assertion,
            f"{{{OWL_NS}}}NamedIndividual",
            {"IRI": object_iri},
        )
