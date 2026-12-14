from __future__ import annotations

import tempfile
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

from fastapi.testclient import TestClient

from app.main import create_app
from app.ontology import DEFAULT_ONTOLOGY_PATH, OntologyData

OWL_NS = "http://www.w3.org/2002/07/owl#"
NS = {"owl": OWL_NS}


class OntologyTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.ontology = OntologyData(DEFAULT_ONTOLOGY_PATH)

    def test_loads_diseases_symptoms_and_exposure_options(self) -> None:
        self.assertEqual(len(self.ontology.diseases), 21)
        self.assertIn("DemamTinggi", self.ontology.symptoms)
        self.assertEqual(len(self.ontology.environments), 5)
        self.assertEqual(len(self.ontology.seasons), 2)

    def test_manifestation_timing_is_attached_to_symptom_evidence(self) -> None:
        dengue_symptoms = self.ontology.symptoms_by_disease["Dengue"]
        self.assertEqual(dengue_symptoms["DemamTinggi"], 1)


class ApiTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary_directory = tempfile.TemporaryDirectory()
        self.store_path = Path(self.temporary_directory.name) / "consultations.sqlite3"
        self.client = TestClient(
            create_app(DEFAULT_ONTOLOGY_PATH, case_store_path=self.store_path)
        )

    def tearDown(self) -> None:
        self.temporary_directory.cleanup()

    def test_health_and_questions_are_available(self) -> None:
        health = self.client.get("/api/health")
        questions = self.client.get("/api/questions")

        self.assertEqual(health.status_code, 200)
        self.assertTrue(health.json()["ontology_loaded"])
        self.assertEqual(health.json()["disease_count"], 21)
        self.assertEqual(questions.status_code, 200)
        self.assertIn("DemamTinggi", [item["id"] for item in questions.json()["symptoms"]])
        self.assertIn("KejangDanKelumpuhanOtot", [
            item["id"] for item in questions.json()["danger_signs"]
        ])
        self.assertEqual(self.client.get("/api/symptoms").status_code, 200)

    def test_consultation_ranks_diseases_by_matching_symptom_count(self) -> None:
        response = self.client.post(
            "/api/consultations",
            json={
                "name": "Nama Uji",
                "consent": True,
                "symptoms": ["DemamTinggi", "NyeriSendi"],
                "symptom_onset_days": {"DemamTinggi": 2},
            },
        )

        self.assertEqual(response.status_code, 200)
        result = response.json()["results"][0]
        self.assertEqual(result["id"], "Dengue")
        self.assertEqual(result["matched_symptom_count"], 2)
        self.assertEqual(
            next(item["onset_day"] for item in result["matched_symptoms"] if item["id"] == "DemamTinggi"),
            1,
        )
        self.assertEqual(
            next(
                item["reported_onset_day"]
                for item in result["matched_symptoms"]
                if item["id"] == "DemamTinggi"
            ),
            2,
        )
        self.assertIn("kecocokan gejala", response.json()["matching_method"])

    def test_danger_sign_triggers_urgent_message_without_symptoms(self) -> None:
        response = self.client.post(
            "/api/consultations",
            json={
                "name": "Nama Uji",
                "consent": True,
                "danger_signs": ["KejangDanKelumpuhanOtot"],
            },
        )

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()["emergency"])
        self.assertIn("Segera cari pertolongan medis", response.json()["message"])
        self.assertEqual(response.json()["results"], [])

    def test_no_symptom_match_is_reported_without_inventing_results(self) -> None:
        response = self.client.post(
            "/api/consultations",
            json={"name": "Nama Uji", "consent": True, "symptoms": []},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["results"], [])
        self.assertIn("konsultasikan dengan tenaga kesehatan", response.json()["message"])

    def test_onset_day_must_belong_to_a_selected_symptom(self) -> None:
        response = self.client.post(
            "/api/consultations",
            json={
                "symptoms": [],
                "name": "Nama Uji",
                "consent": True,
                "symptom_onset_days": {"DemamTinggi": 2},
            },
        )

        self.assertEqual(response.status_code, 422)

    def test_onset_day_must_be_a_positive_integer(self) -> None:
        response = self.client.post(
            "/api/consultations",
            json={
                "symptoms": ["DemamTinggi"],
                "name": "Nama Uji",
                "consent": True,
                "symptom_onset_days": {"DemamTinggi": 0},
            },
        )

        self.assertEqual(response.status_code, 422)

    def test_unknown_ids_are_rejected(self) -> None:
        response = self.client.post(
            "/api/consultations",
            json={
                "name": "Nama Uji",
                "consent": True,
                "symptoms": ["GejalaRekaan"],
            },
        )

        self.assertEqual(response.status_code, 422)

    def test_completed_consultation_is_recorded_in_separate_ontology(self) -> None:
        response = self.client.post(
            "/api/consultations",
            json={
                "name": "Siti Pengguna",
                "consent": True,
                "symptoms": ["DemamTinggi", "NyeriSendi"],
            },
        )

        self.assertEqual(response.status_code, 200)
        case_id = response.json()["case_id"]
        ontology_path = self.store_path.with_suffix(".owx")
        root = ET.parse(ontology_path).getroot()
        assertions = root.findall("owl:ClassAssertion", NS)
        self.assertTrue(
            any(
                list(assertion)[0].attrib["IRI"].endswith("#KasusPasien")
                and list(assertion)[1].attrib["IRI"].endswith("#" + case_id)
                for assertion in assertions
            )
        )
        data_assertions = root.findall("owl:DataPropertyAssertion", NS)
        self.assertTrue(
            any(
                list(assertion)[0].attrib["IRI"].endswith("#namaPasien")
                and list(assertion)[1].attrib["IRI"].endswith("#" + case_id)
                and list(assertion)[2].text == "Siti Pengguna"
                for assertion in data_assertions
            )
        )
        object_assertions = root.findall("owl:ObjectPropertyAssertion", NS)
        self.assertTrue(
            any(
                list(assertion)[0].attrib["IRI"].endswith("#mengalamiGejala")
                and list(assertion)[1].attrib["IRI"].endswith("#" + case_id)
                and list(assertion)[2].attrib["IRI"].endswith("#DemamTinggi")
                for assertion in object_assertions
            )
        )
        self.assertTrue(
            any(
                list(assertion)[0].attrib["IRI"].endswith("#dugaanPenyakit")
                and list(assertion)[1].attrib["IRI"].endswith("#" + case_id)
                and list(assertion)[2].attrib["IRI"].endswith("#Dengue")
                for assertion in object_assertions
            )
        )
        source_root = ET.parse(DEFAULT_ONTOLOGY_PATH).getroot()
        self.assertEqual(
            root.attrib["ontologyIRI"],
            source_root.attrib["ontologyIRI"],
        )
        expected_cases = (
            sum(
                1
                for assertion in source_root.findall("owl:ClassAssertion", NS)
                if list(assertion)[0].attrib["IRI"].endswith("#KasusPasien")
            )
            + 1
        )
        self.assertEqual(
            sum(
                1
                for assertion in root.findall("owl:ClassAssertion", NS)
                if list(assertion)[0].attrib["IRI"].endswith("#KasusPasien")
            ),
            expected_cases,
        )
        self.assertEqual(len(root.findall("owl:DLSafeRule", NS)), 4)

    def test_consultation_requires_storage_consent(self) -> None:
        response = self.client.post(
            "/api/consultations",
            json={
                "name": "Nama Uji",
                "consent": False,
                "symptoms": ["DemamTinggi"],
            },
        )

        self.assertEqual(response.status_code, 422)

    def test_unknown_disease_returns_not_found(self) -> None:
        response = self.client.get("/api/diseases/PenyakitRekaan")

        self.assertEqual(response.status_code, 404)

    def test_knowledge_tree_and_dictionary_details_are_available(self) -> None:
        tree = self.client.get("/api/knowledge/tree")

        self.assertEqual(tree.status_code, 200)
        payload = tree.json()
        self.assertEqual(len(payload["diseases"]), 21)
        dengue = next(item for item in payload["diseases"] if item["id"] == "Dengue")
        self.assertEqual(dengue["label"], "Demam Berdarah")
        self.assertIn("DBD", dengue["aliases"])
        self.assertIn("DemamTinggi", [item["id"] for item in dengue["symptoms"]])

        detail = self.client.get("/api/knowledge/diseases/Dengue")
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.json()["source"], dengue["source"])

        symptom = self.client.get("/api/knowledge/symptoms/DemamTinggi")
        self.assertEqual(symptom.status_code, 200)
        self.assertTrue(symptom.json()["description"])
        self.assertIn(
            "Demam Berdarah",
            [item["label"] for item in symptom.json()["related_diseases"]],
        )

        self.assertEqual(
            self.client.get("/api/knowledge/diseases/PenyakitRekaan").status_code,
            404,
        )
        self.assertEqual(
            self.client.get("/api/knowledge/symptoms/GejalaRekaan").status_code,
            404,
        )

    def test_invalid_ontology_reports_degraded_health_and_service_unavailable(self) -> None:
        with self.assertLogs("app.main", level="ERROR"):
            client = TestClient(create_app("ontologi-tidak-ada.owx"))

        self.assertEqual(client.get("/api/health").json()["status"], "degraded")
        self.assertEqual(client.get("/api/questions").status_code, 503)

    def test_frontend_is_served(self) -> None:
        response = self.client.get("/")

        self.assertEqual(response.status_code, 200)
        self.assertIn("Tanya Tropis", response.text)
        self.assertEqual(response.headers["cache-control"], "no-cache")
        stylesheet = self.client.get("/static/styles.css")
        self.assertEqual(stylesheet.status_code, 200)
        self.assertEqual(stylesheet.headers["cache-control"], "no-cache")
        script = self.client.get("/static/app.js")
        self.assertEqual(script.status_code, 200)
        self.assertEqual(script.headers["cache-control"], "no-cache")
        self.assertIn("patient-name", script.text)
        self.assertIn("consent", script.text)
        self.assertIn("tanya-tropis-consultation-draft-v1", script.text)
        self.assertIn("Kemungkinan keterkaitan", script.text)
        knowledge_script = self.client.get("/static/knowledge.js")
        self.assertEqual(knowledge_script.status_code, 200)
        self.assertIn("knowledge-tree", knowledge_script.text)
        self.assertIn("tree-symptom-node", knowledge_script.text)
        self.assertIn("Gunakan gejala ini dalam konsultasi", knowledge_script.text)
        self.assertIn("appendInteractiveSymptomSection", knowledge_script.text)
        self.assertIn("knowledge-symptom-panel", self.client.get("/").text)
        self.assertIn("clearDiseaseSelection", knowledge_script.text)
        self.assertIn("clearSymptomSelection", knowledge_script.text)
        self.assertIn("detail-close-button", knowledge_script.text)


if __name__ == "__main__":
    unittest.main()
