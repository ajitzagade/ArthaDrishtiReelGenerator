"""
Lip-sync Pipeline: Uses SyncLabs API to match regional-language audio
to the narrator's mouth movements in each raw video clip.
"""
import asyncio
import logging
import time
from pathlib import Path

import httpx
from tenacity import retry, stop_after_attempt, wait_exponential

from config import get_settings
from models import Scene, SceneStatus

logger = logging.getLogger(__name__)
settings = get_settings()

SYNCLABS_BASE = "https://api.synclabs.so"
POLL_INTERVAL = 8   # seconds
MAX_POLL_TIME = 300  # 5 minutes per clip


@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=2, min=4, max=20))
async def _submit_lipsync_job(
    video_path: Path,
    audio_path: Path,
    client: httpx.AsyncClient,
) -> str:
    """Upload video + audio to SyncLabs and return the job ID."""
    url = f"{SYNCLABS_BASE}/video"
    headers = {"x-api-key": settings.synclabs_api_key}

    # SyncLabs accepts multipart form with file uploads
    with open(video_path, "rb") as vf, open(audio_path, "rb") as af:
        files = {
            "video": (video_path.name, vf, "video/mp4"),
            "audio": (audio_path.name, af, "audio/mpeg"),
        }
        data = {
            "model": "sync-1.9.0-beta",   # Latest SyncLabs model
            "synergize": "true",           # Enhanced mouth movement naturalness
            "maxFaceSize": "0.70",         # % of frame — good for talking-head style
        }
        resp = await client.post(url, headers=headers, files=files, data=data, timeout=120.0)
        resp.raise_for_status()

    job_id = resp.json()["id"]
    logger.info(f"SyncLabs job submitted: {job_id} (scene: {video_path.stem})")
    return job_id


async def _poll_lipsync_job(job_id: str, client: httpx.AsyncClient) -> str:
    """Poll SyncLabs until the job is done. Returns the output video URL."""
    url = f"{SYNCLABS_BASE}/video/{job_id}"
    headers = {"x-api-key": settings.synclabs_api_key}
    deadline = time.time() + MAX_POLL_TIME

    while time.time() < deadline:
        resp = await client.get(url, headers=headers, timeout=30.0)
        resp.raise_for_status()
        data = resp.json()
        status = data.get("status", "").lower()

        if status == "completed":
            video_url = data.get("videoUrl") or data.get("url")
            if not video_url:
                raise RuntimeError(f"SyncLabs job {job_id} completed but no URL returned.")
            return video_url

        if status in ("failed", "error"):
            raise RuntimeError(f"SyncLabs job {job_id} failed: {data.get('error')}")

        logger.debug(f"SyncLabs job {job_id} status={status}")
        await asyncio.sleep(POLL_INTERVAL)

    raise TimeoutError(f"SyncLabs job {job_id} timed out after {MAX_POLL_TIME}s")


async def _download_lipsync_video(
    url: str, output_path: Path, client: httpx.AsyncClient
) -> None:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    async with client.stream("GET", url, timeout=120.0) as resp:
        resp.raise_for_status()
        with open(output_path, "wb") as f:
            async for chunk in resp.aiter_bytes(8192):
                f.write(chunk)
    logger.info(f"Lip-synced video saved: {output_path}")


async def _generate_local_mock_lipsync(scenes: list[Scene], job_dir: Path) -> list[Scene]:
    """Fallback method: Maps audio and video using FFmpeg without actual lip sync."""
    clips_dir = job_dir / "lipsync_clips"
    clips_dir.mkdir(parents=True, exist_ok=True)
    
    for scene in scenes:
        if not scene.raw_video_url or not scene.audio_url:
            continue
            
        output_path = clips_dir / f"scene_{scene.scene_number:02d}.mp4"
        logger.info(f"[Local LipSync] Merging audio and video for scene {scene.scene_number}...")
        
        # FFmpeg command to safely copy video and replace/add audio track
        cmd = [
            "ffmpeg", "-y",
            "-i", scene.raw_video_url,
            "-i", scene.audio_url,
            "-c:v", "copy",
            "-c:a", "aac",
            "-map", "0:v:0",
            "-map", "1:a:0",
            "-shortest",
            str(output_path)
        ]
        
        proc = await asyncio.create_subprocess_exec(
            *cmd, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE
        )
        _, stderr = await proc.communicate()
        if proc.returncode != 0:
            raise RuntimeError(f"FFmpeg mock lipsync failed: {stderr.decode()}")
            
        scene.lipsync_video_url = str(output_path)
        scene.status = SceneStatus.completed
        
    return scenes


async def sync_lips(scenes: list[Scene], job_dir: Path) -> list[Scene]:
    """
    Run lip-sync for all scenes sequentially (SyncLabs rate limits
    concurrent uploads from a single API key).
    Populates scene.lipsync_video_url with the local file path.
    """
    if getattr(settings, "use_local_i2v", False):
        logger.warning("USE_LOCAL_I2V is ON: Bypassing SyncLabs Lip-Sync. Merging audio and video locally via FFmpeg.")
        return await _generate_local_mock_lipsync(scenes, job_dir)

    async with httpx.AsyncClient() as client:
        for scene in scenes:
            if not scene.raw_video_url or not scene.audio_url:
                logger.warning(f"Scene {scene.scene_number} missing video or audio — skipping lip-sync.")
                continue

            video_path = Path(scene.raw_video_url)
            audio_path = Path(scene.audio_url)

            job_id = await _submit_lipsync_job(video_path, audio_path, client)
            output_url = await _poll_lipsync_job(job_id, client)

            output_path = job_dir / "lipsync_clips" / f"scene_{scene.scene_number:02d}.mp4"
            await _download_lipsync_video(output_url, output_path, client)
            scene.lipsync_video_url = str(output_path)

    return scenes
