# 🛠️ Meeting Copilot — Developer & User Guide

This guide covers setup, architecture, and live usage for the **Meeting Copilot** platform.

---

## 🏗️ System Overview

Meeting Copilot consists of two core applications:

1. **FastAPI Backend (`backend/`)**:
   - Manages SQLite database state and meeting lifecycles.
   - Connects live browser audio streams directly to Deepgram's persistent WebSocket API (`wss://api.deepgram.com/v1/listen`).
   - Orchestrates LLM Q&A, automatic action item extraction, and executive summaries using Google Gemini (`gemini-3.5-flash`).
   - Serves REST endpoints for meeting history, search, audio uploads, and multi-format exports (Markdown & HTML).

2. **Next.js Frontend (`frontend/`)**:
   - Built on Next.js 16 (App Router) & React 19.
   - Live microphone capture via Web Audio API & MediaRecorder (streaming 250ms WebM/Opus audio slices).
   - Real-time transcript feed with dynamic speaker diarization badge colors.
   - Live AI Copilot Q&A chat panel with timestamp citations.
   - Multi-view navigation: Active Meeting, Past Meetings explorer, Audio Upload, and Knowledge Base RAG.

---

## ⚙️ Environment Variables

Create `backend/.env` with the following configuration:

```env
HOST=0.0.0.0
PORT=8000
DEBUG=True
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000

# STT Configuration
# Options: "auto", "deepgram", "whisper", or "mock"
STT_PROVIDER=auto
DEEPGRAM_API_KEY=your_deepgram_api_key_here

# LLM Configuration
# Options: "auto", "gemini", "openai", or "mock"
LLM_PROVIDER=auto
GEMINI_API_KEY=your_gemini_api_key_here
```

Create `frontend/.env.local` (optional, defaults to `http://localhost:8000`):

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
```

---

## 🚀 Running the Services

### 1. Backend Server

```bash
cd backend
python -m venv ../.venv
source ../.venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

- API docs: `http://localhost:8000/docs`
- Health check: `http://localhost:8000/api/health`

### 2. Frontend Development Server

```bash
cd frontend
npm install
npm run dev
```

- Open `http://localhost:3000` in Google Chrome or any modern browser with microphone permissions.

---

## 🎙️ Live Meeting Usage Flow

1. Click **"Start Microphone"** to begin streaming your voice. The status indicator will turn red ("Live Mic Active").
2. Speak naturally — Deepgram will transcribe your words in real time with speaker diarization.
3. If an action item is mentioned (e.g. *"I will prepare the deployment checklist by Friday"*), it will automatically appear in the **Action Items** checklist in the right panel.
4. Ask questions in the **Live Copilot Q&A** panel (e.g. *"What did we discuss about the timeline?"*), and Gemini will respond with answers and source timestamps.
5. Click **"End Meeting"** to stop recording and generate a comprehensive executive summary with key takeaways.
6. Export the meeting notes anytime using **"Export HTML"** (for styled reports) or **"Export MD"** (for Markdown).

---

## 🧪 Running Automated Tests

Run the backend pytest suite:

```bash
cd backend
PYTHONPATH=. ../.venv/bin/pytest tests/
```

Verify frontend TypeScript types and build:

```bash
cd frontend
npm run build
```

