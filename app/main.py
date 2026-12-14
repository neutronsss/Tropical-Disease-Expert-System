from __future__ import annotations

import logging
import os
import uuid
from collections.abc import Awaitable, Callable
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles

from app.case_store import CaseStoreError, ConsultationCaseStore
from app.knowledge import knowledge_disease, knowledge_symptom, knowledge_tree
from app.ontology import DEFAULT_ONTOLOGY_PATH, OntologyData, OntologyLoadError
from app.schemas import (
    ConsultationRequest,
    ConsultationResponse,
    DiseaseDetails,
    HealthResponse,
    KnowledgeDisease,
    KnowledgeSymptomDetail,
    KnowledgeTreeResponse,
    OntologyItem,
    QuestionsResponse,
)
from app.services import build_questions, consult, disease_details

logger = logging.getLogger(__name__)
STATIC_DIR = Path(__file__).resolve().parent / "static"


def create_app(
    ontology_path: Path | str | None = None,
    case_store_path: Path | str | None = None,
) -> FastAPI:
    app = FastAPI(
        title="Tanya Jawab Penyakit Tropis",
        description="Informasi awal berdasarkan relasi di dalam ontologi OWL/XML.",
        version="1.0.0",
    )

    @app.middleware("http")
    async def revalidate_frontend_assets(
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        response = await call_next(request)
        if request.url.path == "/" or request.url.path.startswith("/static/"):
            response.headers["Cache-Control"] = "no-cache"
        return response

    selected_path = ontology_path or os.environ.get(
        "ONTOLOGY_PATH", str(DEFAULT_ONTOLOGY_PATH)
    )
    selected_case_store_path = case_store_path or os.environ.get(
        "CONSULTATION_STORE_PATH",
        str(Path(__file__).resolve().parent.parent / "data" / "consultations.sqlite3"),
    )
    case_store = ConsultationCaseStore(selected_case_store_path, selected_path)
    ontology: OntologyData | None = None
    load_error: str | None = None

    try:
        ontology = OntologyData(selected_path)
    except OntologyLoadError:
        logger.exception("Ontologi tidak dapat dimuat.")
        load_error = "Basis pengetahuan tidak dapat dimuat; periksa konfigurasi dan log layanan."

    def require_ontology() -> OntologyData:
        if ontology is None:
            raise HTTPException(
                status_code=503,
                detail=load_error or "Basis pengetahuan tidak tersedia.",
            )
        return ontology

    @app.get("/api/health", response_model=HealthResponse)
    def health() -> dict[str, Any]:
        return {
            "status": "ok" if ontology is not None else "degraded",
            "ontology_loaded": ontology is not None,
            "disease_count": len(ontology.diseases) if ontology is not None else 0,
            "message": (
                "Basis pengetahuan siap digunakan."
                if ontology is not None
                else load_error
            ),
        }

    @app.get("/api/questions", response_model=QuestionsResponse)
    def questions() -> dict[str, object]:
        return build_questions(require_ontology())

    @app.get("/api/symptoms", response_model=list[OntologyItem])
    def symptoms() -> list[dict[str, str]]:
        return build_questions(require_ontology())["symptoms"]

    @app.get("/api/knowledge/tree", response_model=KnowledgeTreeResponse)
    def knowledge() -> dict[str, object]:
        return knowledge_tree(require_ontology())

    @app.get("/api/knowledge/diseases/{disease_id}", response_model=KnowledgeDisease)
    def knowledge_disease_detail(disease_id: str) -> dict[str, object]:
        entry = knowledge_disease(require_ontology(), disease_id)
        if entry is None:
            raise HTTPException(status_code=404, detail="Penyakit tidak ditemukan.")
        return entry

    @app.get(
        "/api/knowledge/symptoms/{symptom_id}",
        response_model=KnowledgeSymptomDetail,
    )
    def knowledge_symptom_detail(symptom_id: str) -> dict[str, object]:
        entry = knowledge_symptom(require_ontology(), symptom_id)
        if entry is None:
            raise HTTPException(status_code=404, detail="Gejala tidak ditemukan.")
        return entry

    @app.post("/api/consultations", response_model=ConsultationResponse)
    def consultations(request: ConsultationRequest) -> dict[str, object]:
        data = require_ontology()
        name = request.name.strip()
        if not name:
            raise HTTPException(status_code=422, detail="Nama tidak boleh kosong.")
        if not request.consent:
            raise HTTPException(
                status_code=422,
                detail="Persetujuan penyimpanan diperlukan untuk mengirim konsultasi.",
            )
        unknown_symptoms = set(request.symptoms) - data.symptoms
        unknown_danger_signs = set(request.danger_signs) - data.danger_signs
        unknown_onset_symptoms = set(request.symptom_onset_days) - set(request.symptoms)
        if unknown_symptoms or unknown_danger_signs or unknown_onset_symptoms:
            unknown_ids = sorted(
                unknown_symptoms | unknown_danger_signs | unknown_onset_symptoms
            )
            raise HTTPException(
                status_code=422,
                detail=(
                    "ID gejala/tanda bahaya tidak dikenal, atau hari mulai diisi untuk "
                    f"gejala yang tidak dipilih: {', '.join(unknown_ids)}"
                ),
            )
        if request.environment is not None and request.environment not in data.environments:
            raise HTTPException(status_code=422, detail="ID lingkungan tidak dikenal.")
        if request.season is not None and request.season not in data.seasons:
            raise HTTPException(status_code=422, detail="ID musim tidak dikenal.")

        merged_onset_days = dict(request.symptom_onset_days)
        extra_pellet_days: set[int] = set()
        for sym_id, week_range in request.symptom_duration_weeks.items():
            if sym_id not in data.symptoms:
                continue
            lo_w = min(week_range.min_weeks, week_range.max_weeks)
            hi_w = max(week_range.min_weeks, week_range.max_weeks)
            lo_day = 1 if lo_w == 0 else lo_w * 7
            hi_day = 7 if hi_w == 0 else hi_w * 7
            mid_day = max(1, (lo_day + hi_day) // 2)
            extra_pellet_days.update({lo_day, mid_day, hi_day})
            if lo_w == 0:
                extra_pellet_days.add(3)
            if sym_id not in merged_onset_days:
                merged_onset_days[sym_id] = lo_day if lo_w == 0 else mid_day

        result = consult(
            data,
            {
                "symptoms": request.symptoms,
                "danger_signs": request.danger_signs,
                "symptom_onset_days": merged_onset_days,
                "extra_pellet_days": sorted(extra_pellet_days),
                "environment": request.environment,
                "season": request.season,
                "travel_history": request.travel_history,
            },
        )
        case_id = "KasusPengguna_" + uuid.uuid4().hex
        try:
            case_store.save_case(
                case_id,
                name,
                list(dict.fromkeys(request.symptoms + request.danger_signs)),
                [str(match["id"]) for match in result["results"]],
                request.environment,
                request.season,
                request.travel_history,
            )
        except CaseStoreError as exc:
            logger.exception("Kasus konsultasi tidak dapat disimpan.")
            raise HTTPException(
                status_code=500,
                detail="Konsultasi tidak dapat disimpan; hasil tidak ditampilkan.",
            ) from exc
        result["case_id"] = case_id
        return result

    @app.get("/api/diseases/{disease_id}", response_model=DiseaseDetails)
    def disease(disease_id: str) -> dict[str, object]:
        data = require_ontology()
        if disease_id not in data.diseases:
            raise HTTPException(status_code=404, detail="Penyakit tidak ditemukan dalam ontologi.")
        return disease_details(data, disease_id)

    @app.get("/", include_in_schema=False)
    def index() -> FileResponse:
        return FileResponse(STATIC_DIR / "index.html")

    app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
    return app


app = create_app()
