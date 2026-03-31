from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    # App
    app_name: str = "ArthaDrishti Reel Studio"
    debug: bool = False
    cors_origins: list[str] = ["http://localhost:3000", "https://arthadrishti.com"]

    # Redis / Celery
    redis_url: str = "redis://localhost:6379/0"

    # Google / Gemini
    google_api_key: str = ""
    gcs_bucket_name: str = "arthadrishti-reels"
    google_application_credentials: str = ""

    # ElevenLabs
    elevenlabs_api_key: str = ""

    # Runway (I2V)
    runway_api_key: str = ""
    runway_api_secret: str = ""
    use_local_i2v: bool = False

    # SyncLabs (lip-sync)
    synclabs_api_key: str = ""

    # Storage paths (local temp)
    temp_dir: str = "/tmp/arthadrishti"

    # Video specs
    video_width: int = 1080
    video_height: int = 1920
    scene_duration: float = 7.5
    total_scenes: int = 8

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
