"""
Subtitle Generator: Creates a .srt file from scene voiceover timings.
Uses ElevenLabs audio duration metadata or falls back to character-count estimation.
"""
import srt
import datetime
import logging
from pathlib import Path

from models import Scene

logger = logging.getLogger(__name__)


def _estimate_duration(text: str, words_per_minute: int = 140) -> float:
    """Rough estimate: WPM for spoken Marathi/Hindi is slower than English."""
    words = len(text.split())
    return (words / words_per_minute) * 60.0


def generate_srt(scenes: list[Scene], output_path: Path) -> Path:
    """
    Generate a .srt subtitle file from scene voiceovers.
    Each scene's subtitle is split so text isn't on-screen for more than 40 chars at a time.
    """
    entries = []
    idx = 1

    for scene in scenes:
        start_sec = scene.start_time
        end_sec = scene.end_time
        text = scene.voiceover.strip()

        # Split text into chunks of ~40 chars for readability
        words = text.split()
        chunks = []
        current_chunk: list[str] = []
        current_len = 0

        for word in words:
            if current_len + len(word) + 1 > 40 and current_chunk:
                chunks.append(" ".join(current_chunk))
                current_chunk = [word]
                current_len = len(word)
            else:
                current_chunk.append(word)
                current_len += len(word) + 1
        if current_chunk:
            chunks.append(" ".join(current_chunk))

        # Distribute time evenly across chunks
        chunk_duration = (end_sec - start_sec) / max(len(chunks), 1)
        for i, chunk in enumerate(chunks):
            chunk_start = start_sec + i * chunk_duration
            chunk_end = chunk_start + chunk_duration - 0.1  # small gap

            entries.append(srt.Subtitle(
                index=idx,
                start=datetime.timedelta(seconds=chunk_start),
                end=datetime.timedelta(seconds=chunk_end),
                content=chunk,
            ))
            idx += 1

    srt_content = srt.compose(entries)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(srt_content, encoding="utf-8")
    logger.info(f"SRT file written: {output_path} ({len(entries)} entries)")
    return output_path
