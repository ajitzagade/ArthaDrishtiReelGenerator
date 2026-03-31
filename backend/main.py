"""
FastAPI Application — ArthaDrishti Reel Studio Backend
"""
import json
import logging
import uuid
from datetime import datetime, timezone
from pathlib import Path

import redis as redis_lib
from fastapi import FastAPI, HTTPException, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse

from config import get_settings
from models import (
    GenerateRequest, GenerateResponse, JobStatusResponse,
    VoiceListResponse, VoiceOption, Language
)
from tasks import celery_app, generate_reel_task, _set_job_status

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)
settings = get_settings()

# ─── App ──────────────────────────────────────────────────────────────────────
app = FastAPI(
    title="ArthaDrishti Reel Studio API",
    description="AI-powered multilingual financial education reel generator",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Redis ────────────────────────────────────────────────────────────────────
def get_redis():
    return redis_lib.from_url(settings.redis_url, decode_responses=True)


# ─── Routes ───────────────────────────────────────────────────────────────────

@app.get("/health")
async def health():
    return {"status": "ok", "service": settings.app_name}


@app.post("/api/generate", response_model=GenerateResponse, status_code=202)
async def generate_reel(request: GenerateRequest):
    """
    Enqueue a new reel generation job.
    Returns a job_id immediately; the client polls /api/status/{job_id}.
    """
    job_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()

    # Initial status in Redis
    _set_job_status(job_id, {
        "job_id": job_id,
        "status": "pending",
        "progress_pct": 0,
        "current_step": "Queued",
        "scenes": [],
        "script": None,
        "download_url": None,
        "error": None,
        "created_at": now,
        "updated_at": now,
    })

    # Enqueue Celery task
    generate_reel_task.apply_async(
        kwargs={
            "job_id": job_id,
            "topic": request.topic,
            "language": request.language.value,
            "image_b64": request.image_b64,
            "voice_id": request.voice_id,
            "custom_scenes": [s.model_dump() for s in request.custom_scenes] if request.custom_scenes else None,
        },
        task_id=job_id,
    )

    logger.info(f"Job {job_id} enqueued for topic='{request.topic}' lang={request.language}")
    return GenerateResponse(job_id=job_id)


@app.get("/api/status/{job_id}", response_model=JobStatusResponse)
async def get_job_status(job_id: str):
    """Poll job status. Frontend calls this every 3 seconds."""
    r = get_redis()
    data = r.get(f"job:{job_id}")
    if not data:
        raise HTTPException(status_code=404, detail="Job not found")

    payload = json.loads(data)
    # Ensure required fields have defaults for older job records
    payload.setdefault("created_at", "")
    payload.setdefault("updated_at", "")
    return JobStatusResponse(**payload)


@app.get("/api/download/{job_id}")
async def download_reel(job_id: str):
    """Stream the final .mp4 to the client."""
    r = get_redis()
    data = r.get(f"job:{job_id}")
    if not data:
        raise HTTPException(status_code=404, detail="Job not found")

    payload = json.loads(data)
    if payload.get("status") != "completed":
        raise HTTPException(status_code=400, detail="Video not yet ready")

    final_path = Path(payload.get("final_path", ""))
    if not final_path.exists():
        raise HTTPException(status_code=404, detail="Video file not found on disk")

    return FileResponse(
        path=str(final_path),
        media_type="video/mp4",
        filename=f"arthadrishti_reel_{job_id[:8]}.mp4",
        headers={"Content-Disposition": f'attachment; filename="arthadrishti_reel_{job_id[:8]}.mp4"'},
    )


@app.get("/api/voices", response_model=VoiceListResponse)
async def list_voices():
    """Return available ElevenLabs voices for the language picker UI."""
    from pipeline.tts import list_available_voices
    voices_raw = await list_available_voices()
    voices = [
        VoiceOption(
            voice_id=v["voice_id"],
            name=v["name"],
            language=Language.english,   # simplified — UI can use the raw language string
            preview_url=v.get("preview_url"),
        )
        for v in voices_raw
    ]
    return VoiceListResponse(voices=voices)


@app.post("/api/script-preview")
async def preview_script(request: GenerateRequest):
    """
    Generate ONLY the script (step 1) so the user can review/edit
    it in the timeline UI before committing to full video generation.
    """
    from pipeline.llm import generate_script
    script = await generate_script(request.topic, request.language)
    return script.model_dump()
