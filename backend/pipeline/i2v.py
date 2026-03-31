"""
I2V Pipeline: Uses Runway Gen-3 Alpha to generate 8-second video clips
from the reference image + action prompt, maintaining character consistency.
"""
import asyncio
import logging
import base64
import time
from pathlib import Path

import httpx
from tenacity import retry, stop_after_attempt, wait_exponential

from config import get_settings
from models import Scene

logger = logging.getLogger(__name__)
settings = get_settings()

RUNWAY_BASE = "https://api.dev.runwayml.com/v1"
POLL_INTERVAL = 10   # seconds between status checks
MAX_POLL_TIME = 300  # 5 minutes per clip


def _build_action_prompt(action_prompt: str) -> str:
    """
    Wrap the raw action prompt with character consistency instructions.
    The prefix grounds the character so Runway maintains appearance across clips.
    """
    prefix = (
        "A professional Indian woman in business casual attire, "
        "warm and confident expression, indoors with soft lighting. "
    )
    return prefix + action_prompt


@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=2, min=5, max=30))
async def _submit_generation(
    image_b64: str,
    prompt: str,
    client: httpx.AsyncClient,
) -> str:
    """Submit a Runway image-to-video generation task. Returns task_id."""
    url = f"{RUNWAY_BASE}/image_to_video"
    headers = {
        "Authorization": f"Bearer {settings.runway_api_key}",
        "Content-Type": "application/json",
        "X-Runway-Version": "2024-11-06",
    }
    payload = {
        "promptImage": f"data:image/jpeg;base64,{image_b64}",
        "model": "gen3a_turbo",
        "promptText": prompt,
        "duration": 10,    # 10-second clips (slightly longer than 7.5s for trim headroom)
        "ratio": "768:1280",  # 9:16 portrait for 1080x1920
        "watermark": False,
    }
    resp = await client.post(url, json=payload, headers=headers)
    resp.raise_for_status()
    data = resp.json()
    task_id = data["id"]
    logger.info(f"Runway task submitted: {task_id}")
    return task_id


async def _poll_until_done(task_id: str, client: httpx.AsyncClient) -> str:
    """Poll Runway until the task is complete. Returns the video URL."""
    url = f"{RUNWAY_BASE}/tasks/{task_id}"
    headers = {
        "Authorization": f"Bearer {settings.runway_api_key}",
        "X-Runway-Version": "2024-11-06",
    }
    deadline = time.time() + MAX_POLL_TIME

    while time.time() < deadline:
        resp = await client.get(url, headers=headers)
        resp.raise_for_status()
        data = resp.json()
        status = data.get("status")

        if status == "SUCCEEDED":
            output = data.get("output", [])
            if not output:
                raise RuntimeError(f"Runway task {task_id} succeeded but has no output.")
            return output[0]

        if status in ("FAILED", "CANCELLED"):
            raise RuntimeError(f"Runway task {task_id} {status}: {data.get('failure')}")

        logger.debug(f"Task {task_id} status={status}, progress={data.get('progress', 0):.0%}")
        await asyncio.sleep(POLL_INTERVAL)

    raise TimeoutError(f"Runway task {task_id} did not complete within {MAX_POLL_TIME}s")


async def _download_video(url: str, output_path: Path, client: httpx.AsyncClient) -> None:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    async with client.stream("GET", url, timeout=120.0) as resp:
        resp.raise_for_status()
        with open(output_path, "wb") as f:
            async for chunk in resp.aiter_bytes(chunk_size=8192):
                f.write(chunk)
    logger.info(f"Video downloaded: {output_path}")


async def _generate_local_mock_clips(
    scenes: list[Scene],
    image_b64: str,
    job_dir: Path,
) -> list[Scene]:
    """
    Fallback method: Generates 10-second MP4 clips locally using FFmpeg.
    Ensures 9:16 aspect ratio so Lip-sync and Assembly steps continue flawlessly.
    """
    clips_dir = job_dir / "raw_clips"
    clips_dir.mkdir(parents=True, exist_ok=True)
    
    img_path = job_dir / "reference_image.jpg"
    with open(img_path, "wb") as f:
        f.write(base64.b64decode(image_b64))
        
    for scene in scenes:
        output_path = clips_dir / f"scene_{scene.scene_number:02d}.mp4"
        logger.info(f"[Local I2V] Generating mock 10s clip for scene {scene.scene_number}...")
        
        # Slowly zoom into the center to create a dynamic video effect required by SyncLabs
        cmd = [
            "ffmpeg", "-y",
            "-loop", "1",
            "-framerate", "30",
            "-i", str(img_path),
            "-t", "10",
            "-vf", "scale=768:1280:force_original_aspect_ratio=increase,crop=768:1280,zoompan=z='min(zoom+0.0005,1.5)':d=300:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=768x1280",
            "-c:v", "libx264",
            "-pix_fmt", "yuv420p",
            "-shortest",
            str(output_path)
        ]
        
        proc = await asyncio.create_subprocess_exec(
            *cmd, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE
        )
        _, stderr = await proc.communicate()
        if proc.returncode != 0:
            raise RuntimeError(f"FFmpeg mock clip generation failed: {stderr.decode()}")
            
        scene.raw_video_url = str(output_path)
        
    return scenes


async def generate_video_clips(
    scenes: list[Scene],
    image_b64: str,
    job_dir: Path,
) -> list[Scene]:
    """
    Generate all 8 video clips concurrently (respecting Runway's rate limits).
    Populates scene.raw_video_url with the local file path.
    """
    if getattr(settings, "use_local_i2v", False):
        logger.warning("USE_LOCAL_I2V is ON: Bypassing RunwayML and generating local zoom clips via FFmpeg.")
        return await _generate_local_mock_clips(scenes, image_b64, job_dir)

    async with httpx.AsyncClient(timeout=60.0) as client:
        # Submit all tasks first
        tasks: list[tuple[Scene, str]] = []
        for scene in scenes:
            prompt = _build_action_prompt(scene.action_prompt)
            task_id = await _submit_generation(image_b64, prompt, client)
            tasks.append((scene, task_id))
            await asyncio.sleep(2)  # Brief stagger to avoid rate-limit burst

        # Then poll + download
        for scene, task_id in tasks:
            logger.info(f"Polling scene {scene.scene_number} task {task_id}...")
            video_url = await _poll_until_done(task_id, client)
            output_path = job_dir / "raw_clips" / f"scene_{scene.scene_number:02d}.mp4"
            await _download_video(video_url, output_path, client)
            scene.raw_video_url = str(output_path)

    return scenes
