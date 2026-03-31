"""
Assembly Pipeline: Stitches 8 lip-synced clips + subtitles + disclaimer
into a final 1080x1920 H.264 MP4 using FFmpeg.
"""
import logging
import subprocess
import tempfile
from pathlib import Path

from config import get_settings
from models import Scene
from pipeline.subtitles import generate_srt

logger = logging.getLogger(__name__)
settings = get_settings()

# ─── Paths ────────────────────────────────────────────────────────────────────
DISCLAIMER_ASSET = Path(__file__).parent.parent / "assets" / "disclaimer.png"
LOGO_ASSET = Path(__file__).parent.parent / "assets" / "logo.png"
FONT_PATH = Path(__file__).parent.parent / "assets" / "fonts" / "Mukta-Regular.ttf"

W = settings.video_width    # 1080
H = settings.video_height   # 1920

DISCLAIMER_DURATION = 4.0   # seconds appended at the end
DISCLAIMER_TEXT = (
    "Mutual Fund investments are subject to market risks. "
    "Read all scheme related documents carefully. "
    "This content is for educational purposes only."
)


def _run_ffmpeg(args: list[str], step: str) -> None:
    """Run an FFmpeg command and raise on failure."""
    cmd = ["ffmpeg", "-y"] + args
    logger.info(f"FFmpeg [{step}]: {' '.join(cmd[:8])}...")
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        logger.error(f"FFmpeg [{step}] stderr:\n{result.stderr}")
        raise RuntimeError(f"FFmpeg failed at step '{step}': {result.stderr[-500:]}")
    logger.info(f"FFmpeg [{step}] completed successfully.")


def _normalize_clip(input_path: Path, output_path: Path) -> None:
    """Normalize each clip to consistent 1080x1920, 30fps, stereo audio."""
    _run_ffmpeg([
        "-i", str(input_path),
        "-vf", f"scale={W}:{H}:force_original_aspect_ratio=decrease,"
               f"pad={W}:{H}:(ow-iw)/2:(oh-ih)/2:black",
        "-r", "30",
        "-c:v", "libx264",
        "-preset", "fast",
        "-crf", "23",
        "-c:a", "aac",
        "-ar", "44100",
        "-ac", "2",
        str(output_path),
    ], step=f"normalize {input_path.name}")


def _create_concat_list(clip_paths: list[Path], list_file: Path) -> None:
    """Write FFmpeg concat demuxer list file."""
    lines = [f"file '{str(p)}'\n" for p in clip_paths]
    list_file.write_text("".join(lines), encoding="utf-8")


def _create_disclaimer_clip(output_path: Path, duration: float = DISCLAIMER_DURATION) -> None:
    """Generate a 4-second disclaimer screen from text + optional logo."""
    if DISCLAIMER_ASSET.exists():
        # Use designer-provided disclaimer image
        _run_ffmpeg([
            "-loop", "1",
            "-i", str(DISCLAIMER_ASSET),
            "-t", str(duration),
            "-vf", f"scale={W}:{H}:force_original_aspect_ratio=decrease,"
                   f"pad={W}:{H}:(ow-iw)/2:(oh-ih)/2:black",
            "-r", "30",
            "-c:v", "libx264", "-preset", "fast", "-crf", "23",
            "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100",
            "-c:a", "aac", "-shortest",
            str(output_path),
        ], step="disclaimer_from_image")
    else:
        # Generate text-based disclaimer programmatically
        fontsize = 36
        font_arg = f"fontfile={FONT_PATH}:" if FONT_PATH.exists() else ""
        drawtext = (
            f"drawtext={font_arg}"
            f"text='Mutual Fund investments are subject\\nto market risks.\\n\\n"
            f"Read all scheme related documents carefully.\\n\\n"
            f"For educational purposes only.':"
            f"fontsize={fontsize}:fontcolor=white:x=(w-text_w)/2:y=(h-text_h)/2:"
            f"line_spacing=12:"
            f"box=1:boxcolor=black@0.5:boxborderw=20"
        )
        _run_ffmpeg([
            "-f", "lavfi", "-i", f"color=black:s={W}x{H}:r=30:d={duration}",
            "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100",
            "-vf", drawtext,
            "-c:v", "libx264", "-preset", "fast", "-crf", "23",
            "-c:a", "aac", "-t", str(duration),
            str(output_path),
        ], step="disclaimer_text")


def assemble_reel(
    scenes: list[Scene],
    job_dir: Path,
) -> Path:
    """
    Full assembly pipeline:
    1. Normalize each lip-synced clip to 1080x1920 / 30fps
    2. Stitch normalized clips
    3. Create disclaimer clip
    4. Burn subtitles onto stitched video
    5. Concatenate main video + disclaimer
    Returns path to final .mp4
    """
    normalized_dir = job_dir / "normalized"
    normalized_dir.mkdir(parents=True, exist_ok=True)

    # Step 1: Normalize clips
    normalized_clips: list[Path] = []
    for scene in scenes:
        src = Path(scene.lipsync_video_url or scene.raw_video_url or "")
        if not src.exists():
            raise FileNotFoundError(f"Missing clip for scene {scene.scene_number}: {src}")

        out = normalized_dir / f"scene_{scene.scene_number:02d}.mp4"
        _normalize_clip(src, out)
        normalized_clips.append(out)

    # Step 2: Stitch main reel
    main_reel = job_dir / "main_reel.mp4"
    concat_list = job_dir / "concat.txt"
    _create_concat_list(normalized_clips, concat_list)
    _run_ffmpeg([
        "-f", "concat",
        "-safe", "0",
        "-i", str(concat_list),
        "-c", "copy",
        str(main_reel),
    ], step="stitch_main")

    # Step 3: Generate SRT subtitles
    srt_path = job_dir / "subtitles.srt"
    generate_srt(scenes, srt_path)

    # Step 4: Burn subtitles into main reel
    subtitled_reel = job_dir / "main_reel_subtitled.mp4"
    font_arg = f"fontfile={FONT_PATH}:" if FONT_PATH.exists() else ""
    subtitle_filter = (
        f"subtitles={srt_path}:force_style='"
        f"{font_arg}"
        f"Fontsize=28,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,"
        f"Outline=2,Shadow=1,Alignment=2,MarginV=80'"
    )
    _run_ffmpeg([
        "-i", str(main_reel),
        "-vf", subtitle_filter,
        "-c:v", "libx264", "-preset", "fast", "-crf", "22",
        "-c:a", "copy",
        str(subtitled_reel),
    ], step="burn_subtitles")

    # Step 5: Create and append disclaimer
    disclaimer_clip = job_dir / "disclaimer.mp4"
    _create_disclaimer_clip(disclaimer_clip)

    # Step 6: Concatenate main + disclaimer
    final_reel = job_dir / "final_reel.mp4"
    final_concat = job_dir / "final_concat.txt"
    _create_concat_list([subtitled_reel, disclaimer_clip], final_concat)
    _run_ffmpeg([
        "-f", "concat",
        "-safe", "0",
        "-i", str(final_concat),
        "-c:v", "libx264", "-preset", "medium", "-crf", "20",
        "-c:a", "aac", "-b:a", "128k",
        "-movflags", "+faststart",   # Web-optimised MP4
        str(final_reel),
    ], step="final_output")

    logger.info(f"✅ Final reel assembled: {final_reel}")
    return final_reel
