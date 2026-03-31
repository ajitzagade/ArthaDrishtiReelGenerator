"""
TTS Pipeline: Uses ElevenLabs multilingual v2 to generate per-scene audio files.
"""
import logging
import os
from pathlib import Path

import httpx
from tenacity import retry, stop_after_attempt, wait_exponential

from config import get_settings
from models import Language, Scene

logger = logging.getLogger(__name__)
settings = get_settings()

ELEVENLABS_BASE = "https://api.elevenlabs.io/v1"

# ─── Default voice IDs per language ──────────────────────────────────────────
# These can be overridden by the user's voice selection from the UI.
# Using ElevenLabs built-in multilingual voices.
DEFAULT_VOICE_IDS: dict[Language, str] = {
    Language.marathi: "cgSgspJ2msm6clMCkdW9",   # "Aria" — multilingual, clear
    Language.hindi: "EXAVITQu4vr4xnSDxMaL",      # "Sarah" — warm, Indian accent
    Language.english: "21m00Tcm4TlvDq8ikWAM",     # "Rachel" — professional
}

MODEL_ID = "eleven_multilingual_v2"


def _get_voice_id(language: Language, voice_id: str | None) -> str:
    return voice_id or DEFAULT_VOICE_IDS[language]


@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10))
async def _generate_audio_for_scene(
    text: str,
    voice_id: str,
    output_path: Path,
) -> None:
    """Request ElevenLabs TTS and save audio to output_path."""
    url = f"{ELEVENLABS_BASE}/text-to-speech/{voice_id}"
    headers = {
        "xi-api-key": settings.elevenlabs_api_key,
        "Content-Type": "application/json",
        "Accept": "audio/mpeg",
    }
    payload = {
        "text": text,
        "model_id": MODEL_ID,
        "voice_settings": {
            "stability": 0.65,
            "similarity_boost": 0.80,
            "style": 0.3,
            "use_speaker_boost": True,
        },
    }

    async with httpx.AsyncClient(timeout=60.0) as client:
        resp = await client.post(url, json=payload, headers=headers)
        resp.raise_for_status()
        output_path.parent.mkdir(parents=True, exist_ok=True)
        output_path.write_bytes(resp.content)
        logger.info(f"Audio saved: {output_path} ({len(resp.content)} bytes)")


async def generate_audio_files(
    scenes: list[Scene],
    language: Language,
    job_dir: Path,
    voice_id: str | None = None,
) -> list[Scene]:
    """Generate one .mp3 per scene; populate scene.audio_url with local path."""
    vid = _get_voice_id(language, voice_id)
    updated = []

    for scene in scenes:
        audio_path = job_dir / "audio" / f"scene_{scene.scene_number:02d}.mp3"
        logger.info(f"Generating audio for scene {scene.scene_number}...")
        await _generate_audio_for_scene(scene.voiceover, vid, audio_path)
        scene.audio_url = str(audio_path)
        updated.append(scene)

    return updated


async def list_available_voices() -> list[dict]:
    """Fetch ElevenLabs voice library for the voice picker UI."""
    url = f"{ELEVENLABS_BASE}/voices"
    headers = {"xi-api-key": settings.elevenlabs_api_key}

    async with httpx.AsyncClient(timeout=30.0) as client:
        resp = await client.get(url, headers=headers)
        resp.raise_for_status()
        data = resp.json()

    voices = []
    for v in data.get("voices", []):
        labels = v.get("labels", {})
        lang = labels.get("language", "")
        # Filter for Marathi, Hindi, English voices
        if any(kw in lang.lower() for kw in ("marathi", "hindi", "english", "indian", "multilingual")):
            voices.append({
                "voice_id": v["voice_id"],
                "name": v["name"],
                "preview_url": v.get("preview_url"),
                "language": lang,
            })

    return voices
