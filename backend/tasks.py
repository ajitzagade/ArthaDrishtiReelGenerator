"""
Celery Tasks: Orchestrates the full reel generation pipeline,
writing status updates to Redis at each stage for real-time UI tracking.
"""
import asyncio
import base64
import json
import logging
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path

from celery import Celery
from celery.utils.log import get_task_logger

from config import get_settings
from models import (
    GeneratedScript, JobStatus, Language, Scene, SceneStatus
)

settings = get_settings()

# ─── Celery App ───────────────────────────────────────────────────────────────
celery_app = Celery(
    "arthadrishti",
    broker=settings.redis_url,
    backend=settings.redis_url,
)
celery_app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    result_expires=3600 * 24,   # Keep results for 24 hours
    worker_prefetch_multiplier=1,
    task_acks_late=True,
)

logger = get_task_logger(__name__)


# ─── Redis Status Helpers ─────────────────────────────────────────────────────
def _redis_client():
    import redis
    return redis.from_url(settings.redis_url, decode_responses=True)


def _set_job_status(job_id: str, update: dict) -> None:
    r = _redis_client()
    key = f"job:{job_id}"
    existing = r.get(key)
    data = json.loads(existing) if existing else {}
    data.update(update)
    data["updated_at"] = datetime.now(timezone.utc).isoformat()
    r.setex(key, 3600 * 24, json.dumps(data, ensure_ascii=False))


def _update_scene_status(job_id: str, scene_number: int, status: str, stage: str) -> None:
    r = _redis_client()
    key = f"job:{job_id}"
    existing = r.get(key)
    data = json.loads(existing) if existing else {}
    scenes = data.get("scenes", [])
    for s in scenes:
        if s["scene_number"] == scene_number:
            s["status"] = status
            s["stage"] = stage
            break
    data["scenes"] = scenes
    data["updated_at"] = datetime.now(timezone.utc).isoformat()
    r.setex(key, 3600 * 24, json.dumps(data, ensure_ascii=False))


# ─── Main Celery Task ─────────────────────────────────────────────────────────
@celery_app.task(bind=True, name="generate_reel", max_retries=0, time_limit=900)
def generate_reel_task(
    self,
    job_id: str,
    topic: str,
    language: str,
    image_b64: str,
    voice_id: str | None = None,
    custom_scenes: list | None = None,
):
    """
    Main Celery task that orchestrates the full pipeline.
    Updates Redis at each stage so the frontend can show real-time progress.
    """
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)

    try:
        loop.run_until_complete(
            _run_pipeline(job_id, topic, language, image_b64, voice_id, custom_scenes)
        )
    except Exception as exc:
        logger.exception(f"Job {job_id} failed: {exc}")
        _set_job_status(job_id, {
            "status": JobStatus.failed,
            "error": str(exc),
        })
    finally:
        loop.close()


async def _run_pipeline(
    job_id: str,
    topic: str,
    language: str,
    image_b64: str,
    voice_id: str | None,
    custom_scenes: list | None,
) -> None:
    from pipeline.llm import generate_script
    from pipeline.tts import generate_audio_files
    from pipeline.i2v import generate_video_clips
    from pipeline.lipsync import sync_lips
    from pipeline.assemble import assemble_reel

    lang = Language(language)
    job_dir = Path(settings.temp_dir) / job_id
    job_dir.mkdir(parents=True, exist_ok=True)

    # ── Step 1: Generate script ──────────────────────────────────────────────
    _set_job_status(job_id, {
        "status": JobStatus.generating_script,
        "progress_pct": 5,
        "current_step": "Generating script with Gemini...",
    })

    if custom_scenes:
        # User edited the script in the review UI — use their version
        scenes = [Scene(**s) for s in custom_scenes]
        script = GeneratedScript(overview=topic, scenes=scenes)
    else:
        script = await generate_script(topic, lang)
        scenes = script.scenes

    # Initialize per-scene status in Redis
    scene_statuses = [
        {"scene_number": s.scene_number, "title": s.title, "status": SceneStatus.pending, "stage": "queued"}
        for s in scenes
    ]
    _set_job_status(job_id, {
        "script": script.model_dump(),
        "scenes": scene_statuses,
        "progress_pct": 15,
        "current_step": "Script generated. Generating audio...",
    })

    # ── Step 2: Generate audio ───────────────────────────────────────────────
    _set_job_status(job_id, {"status": JobStatus.generating_audio, "progress_pct": 20})

    for scene in scenes:
        _update_scene_status(job_id, scene.scene_number, SceneStatus.in_progress, "audio")

    scenes = await generate_audio_files(scenes, lang, job_dir, voice_id)

    for scene in scenes:
        _update_scene_status(job_id, scene.scene_number, SceneStatus.completed, "audio_done")

    _set_job_status(job_id, {
        "progress_pct": 35,
        "current_step": "Audio generated. Creating video clips...",
    })

    # ── Step 3: Generate video clips ─────────────────────────────────────────
    _set_job_status(job_id, {"status": JobStatus.generating_video, "progress_pct": 40})

    for scene in scenes:
        _update_scene_status(job_id, scene.scene_number, SceneStatus.in_progress, "video")

    scenes = await generate_video_clips(scenes, image_b64, job_dir)

    for scene in scenes:
        _update_scene_status(job_id, scene.scene_number, SceneStatus.completed, "video_done")

    _set_job_status(job_id, {
        "progress_pct": 65,
        "current_step": "Video clips ready. Syncing lip movements...",
    })

    # ── Step 4: Lip-sync ─────────────────────────────────────────────────────
    _set_job_status(job_id, {"status": JobStatus.syncing_lips, "progress_pct": 70})

    for scene in scenes:
        _update_scene_status(job_id, scene.scene_number, SceneStatus.in_progress, "lipsync")

    scenes = await sync_lips(scenes, job_dir)

    for scene in scenes:
        _update_scene_status(job_id, scene.scene_number, SceneStatus.completed, "lipsync_done")

    _set_job_status(job_id, {
        "progress_pct": 85,
        "current_step": "Lip-sync complete. Assembling final reel...",
    })

    # ── Step 5: Assemble final video ─────────────────────────────────────────
    _set_job_status(job_id, {"status": JobStatus.assembling, "progress_pct": 90})
    final_path = assemble_reel(scenes, job_dir)

    _set_job_status(job_id, {
        "status": JobStatus.completed,
        "progress_pct": 100,
        "current_step": "Done!",
        "download_url": f"/api/download/{job_id}",
        "final_path": str(final_path),
    })
    logger.info(f"✅ Job {job_id} completed: {final_path}")
