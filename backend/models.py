from pydantic import BaseModel, Field
from typing import Optional
from enum import Enum


class Language(str, Enum):
    marathi = "marathi"
    hindi = "hindi"
    english = "english"


class JobStatus(str, Enum):
    pending = "pending"
    generating_script = "generating_script"
    generating_audio = "generating_audio"
    generating_video = "generating_video"
    syncing_lips = "syncing_lips"
    assembling = "assembling"
    completed = "completed"
    failed = "failed"


class SceneStatus(str, Enum):
    pending = "pending"
    in_progress = "in_progress"
    completed = "completed"
    failed = "failed"


# ─── Request Models ────────────────────────────────────────────────────────────

class GenerateRequest(BaseModel):
    topic: str = Field(..., min_length=5, max_length=300,
                       description="The financial topic for the reel, e.g. 'Benefits of Term Insurance'")
    language: Language = Language.marathi
    image_b64: str = Field(..., description="Base64-encoded reference photo of the narrator")
    voice_id: Optional[str] = Field(None, description="ElevenLabs voice ID; if None, auto-selected by language")
    custom_scenes: Optional[list["SceneInput"]] = Field(
        None, description="Optional pre-edited scene data (from the review step)")


class SceneInput(BaseModel):
    """Optionally override AI-generated scene content before video generation."""
    scene_number: int = Field(..., ge=1, le=8)
    start_time: float
    end_time: float
    title: str
    voiceover: str
    action_prompt: str
    overlay_description: str


# ─── Scene & Script Models ─────────────────────────────────────────────────────

class Scene(BaseModel):
    scene_number: int
    start_time: float  # seconds
    end_time: float
    title: str
    voiceover: str
    action_prompt: str
    overlay_description: str
    # Populated during pipeline
    audio_url: Optional[str] = None
    raw_video_url: Optional[str] = None
    lipsync_video_url: Optional[str] = None
    status: SceneStatus = SceneStatus.pending


class GeneratedScript(BaseModel):
    overview: str
    scenes: list[Scene]


# ─── Job / Status Models ───────────────────────────────────────────────────────

class JobScene(BaseModel):
    scene_number: int
    title: str
    status: SceneStatus
    stage: str  # "audio", "video", "lipsync", "done"


class JobStatusResponse(BaseModel):
    job_id: str
    status: JobStatus
    progress_pct: int = Field(0, ge=0, le=100)
    current_step: str = ""
    scenes: list[JobScene] = []
    script: Optional[GeneratedScript] = None
    download_url: Optional[str] = None
    error: Optional[str] = None
    created_at: str
    updated_at: str


class GenerateResponse(BaseModel):
    job_id: str
    message: str = "Job enqueued successfully"


# ─── API Meta ─────────────────────────────────────────────────────────────────

class VoiceOption(BaseModel):
    voice_id: str
    name: str
    language: Language
    preview_url: Optional[str] = None


class VoiceListResponse(BaseModel):
    voices: list[VoiceOption]
