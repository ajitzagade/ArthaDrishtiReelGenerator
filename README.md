# 🎬 ArthaDrishti Animated Reel Studio

An end-to-end AI-powered pipeline that converts a **reference photo + topic prompt** into a **60-second, 1080×1920 multilingual financial education reel** — ready to post on Instagram Reels and YouTube Shorts.

---

## Architecture

```
User (Browser)
     │
     ▼
Next.js Frontend (port 3000)
     │  POST /api/generate
     ▼
FastAPI Backend (port 8000)
     │  Celery task → Redis queue
     ▼
Celery Worker
     ├── 1. Gemini 1.5 Pro      → script + 8 scene prompts
     ├── 2. ElevenLabs          → 8 audio files (.mp3)
     ├── 3. Runway Gen-3        → 8 raw video clips
     ├── 4. SyncLabs            → 8 lip-synced clips
     └── 5. FFmpeg              → final 1080×1920 .mp4
                                   (subtitles + disclaimer)
```

---

## Prerequisites

| Tool | Version | Install |
|---|---|---|
| Docker + Docker Compose | Latest | [docker.com](https://docker.com) |
| Node.js | 20+ | [nodejs.org](https://nodejs.org) |
| Python | 3.12+ | [python.org](https://python.org) |
| FFmpeg | 6+ | `brew install ffmpeg` |

---

## Quick Start

### 1. Clone & configure

```bash
git clone <repo-url>
cd ReelGeneration

# Copy env template and fill in your API keys
cp .env.example .env
nano .env
```

### 2. Get API keys

| Service | Get Key | Cost per reel (approx.) |
|---|---|---|
| Google Gemini | [aistudio.google.com](https://aistudio.google.com/app/apikey) | ~$0.02 |
| ElevenLabs | [elevenlabs.io](https://elevenlabs.io/app/settings/api-keys) | ~$0.50 |
| Runway Gen-3 | [dev.runwayml.com](https://dev.runwayml.com) | ~$4.00 (8 × 10s clips) |
| SyncLabs | [app.synclabs.so](https://app.synclabs.so/api-keys) | ~$2.00 (8 clips) |

**Estimated cost per reel: ~$6–8**

### 3. Add assets

```bash
# Create assets directory
mkdir -p backend/assets/fonts

# Download Mukta font (for Devanagari subtitle rendering)
curl -L "https://fonts.google.com/download?family=Mukta" -o mukta.zip
unzip mukta.zip -d backend/assets/fonts/

# Optional: Add your custom disclaimer image (1080×400px PNG)
cp your-disclaimer.png backend/assets/disclaimer.png

# Optional: Google Cloud credentials (if using GCS)
mkdir -p credentials
cp ~/Downloads/gcp-key.json credentials/gcp-key.json
```

### 4. Launch with Docker Compose

```bash
docker compose up --build
```

This starts:
- **Redis** on port 6379
- **FastAPI backend** on port 8000
- **Celery worker** (2 concurrent tasks)
- **Next.js frontend** on port 3000

Open **http://localhost:3000** in your browser.

---

## Running Without Docker (Development)

### Backend

```bash
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt

# Terminal 1: FastAPI
uvicorn main:app --reload --port 8000

# Terminal 2: Celery worker
celery -A tasks.celery_app worker --loglevel=info --concurrency=2

# Terminal 3: Redis (or use Docker)
docker run -p 6379:6379 redis:7-alpine
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

---

## User Flow

```
1. /studio          → Upload photo + enter topic + select language
2. AI generates script (Gemini) — instant preview
3. /studio/preview/review  → Edit voiceover / action prompts / overlays per scene
4. Click "Generate Video" → Celery job starts
5. /studio/preview/progress → Real-time progress per pipeline stage & per scene
6. /studio/preview/result  → Play video + download MP4
```

---

## API Reference

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/generate` | Enqueue a reel generation job |
| `GET` | `/api/status/{job_id}` | Poll job status + progress |
| `GET` | `/api/download/{job_id}` | Download final `.mp4` |
| `POST` | `/api/script-preview` | Generate script only (step 1) |
| `GET` | `/api/voices` | List ElevenLabs voices |
| `GET` | `/docs` | Interactive Swagger UI |

### POST /api/generate — Request body

```json
{
  "topic": "Benefits of Term Insurance",
  "language": "marathi",
  "image_b64": "<base64-encoded-jpeg>",
  "voice_id": "cgSgspJ2msm6clMCkdW9",
  "custom_scenes": null
}
```

---

## Project Structure

```
ReelGeneration/
├── backend/
│   ├── main.py              # FastAPI app
│   ├── config.py            # Settings from .env
│   ├── models.py            # Pydantic models
│   ├── tasks.py             # Celery orchestrator
│   ├── requirements.txt
│   ├── Dockerfile
│   ├── assets/
│   │   ├── disclaimer.png   # Optional custom disclaimer graphic
│   │   └── fonts/
│   │       └── Mukta-Regular.ttf
│   └── pipeline/
│       ├── llm.py           # Gemini script generation
│       ├── tts.py           # ElevenLabs audio
│       ├── i2v.py           # Runway Gen-3 video clips
│       ├── lipsync.py       # SyncLabs lip-sync
│       ├── assemble.py      # FFmpeg stitch + subtitles
│       └── subtitles.py     # .srt generation
├── frontend/
│   ├── next.config.js
│   ├── package.json
│   └── src/
│       ├── app/
│       │   ├── page.tsx                       # Landing page
│       │   ├── layout.tsx
│       │   ├── globals.css                    # Design system
│       │   └── studio/
│       │       ├── page.tsx                   # Creation form
│       │       └── preview/
│       │           ├── review/page.tsx        # Script editor
│       │           ├── progress/page.tsx      # Live tracker
│       │           └── result/page.tsx        # Video player
│       ├── hooks/useJobPolling.ts
│       ├── lib/api.ts
│       └── types/index.ts
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## Customisation

### Swap I2V provider
Edit `backend/pipeline/i2v.py` — replace Runway API calls with Kling (fal.ai) or Pika calls. The interface contract (input: `image_b64 + prompt`, output: `local .mp4 path`) stays the same.

### Swap Lip-sync provider
Edit `backend/pipeline/lipsync.py` — replace SyncLabs with HeyGen or Wav2Lip. Same interface.

### Add a branded disclaimer image
Replace `backend/assets/disclaimer.png` with a 1080×400px PNG. The assembler auto-detects it.

### Change voice defaults
Edit `DEFAULT_VOICE_IDS` in `backend/pipeline/tts.py`.

---

## Compliance Notes

- This tool automatically appends: *"Mutual Fund investments are subject to market risks. Read all scheme related documents carefully."* to every output.
- This is required by SEBI and AMFI guidelines for mutual fund advisory content.
- Ensure your narrator is a SEBI Registered Investment Adviser (RIA) before publishing.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Runway task times out | Increase `MAX_POLL_TIME` in `i2v.py` or use `gen3a_turbo` model |
| Marathi text breaks in subtitles | Install Mukta font in `backend/assets/fonts/` |
| SyncLabs lip-sync looks robotic | Reduce `maxFaceSize` to `0.5` in `lipsync.py` |
| Celery worker not picking tasks | Check Redis connection: `redis-cli ping` |
| Characters look different across scenes | Add more specific character description to the prompt prefix in `i2v.py` |

---

*Built for ArthaDrishti — Making Financial Education Accessible for Every Indian*
