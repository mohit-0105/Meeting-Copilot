# 🎙️ Meeting Copilot

An intelligent, AI-powered meeting assistant designed to capture, transcribe, summarize, and extract actionable insights from your live meetings in real time.

---

## 📌 Overview

**Meeting Copilot** acts as your personal AI note-taker and context assistant during virtual or in-person meetings. By integrating persistent live speech-to-text streaming, LLM-powered conversation intelligence via Google Gemini, and cross-meeting semantic search (RAG), Meeting Copilot ensures you never miss a decision, action item, or critical detail again.

---

## ✨ Key Features

### 1. 🎧 Live Streaming Speech-to-Text (STT) & Audio Processing
- **Persistent Live WebSocket Streaming:** Continuous low-latency audio streaming directly into Deepgram Nova-2 via `wss://api.deepgram.com/v1/listen`.
- **Automatic Codec Detection:** Native WebM/Opus streaming from the browser (250ms timeslices) with no client-side PCM conversion overhead.
- **Speaker Diarization:** Real-time multi-speaker identification with dynamic speaker-colored visual badges.
- **Graceful Fallback:** Automatic degradation to OpenAI Whisper or realistic local simulation if external STT keys are not provided.

### 2. 🤖 In-Meeting AI Copilot
- **Live Q&A Assistant:** Ask the AI questions about topics discussed during the live meeting; powered by Google Gemini (`gemini-3.5-flash`).
- **Context Citations:** Answers include clickable timestamp references matching the exact moment words were spoken.
- **Proactive Facilitator Nudges:** Automated prompt banners suggesting follow-ups, agenda checks, and contingency clarifications.

### 3. 📝 Automated Summaries & Action Items
- **Automated Action Item Extraction:** Heuristic and LLM-powered extraction with assignees, context, and deadline tags.
- **Interactive Checklist:** Mark action items as pending/completed in real-time with instant SQLite synchronization.
- **Executive Summaries:** Comprehensive meeting summaries with key takeaways upon ending a meeting.
- **Multi-Format Export:** Instant export to Markdown and styled HTML reports.

### 4. 🗂️ Multi-View Dashboard & Knowledge Base
- **Active Live Meeting:** Real-time audio stream recording, editable meeting titles, transcript feed, and live Copilot panel.
- **Past Meetings Archive:** Searchable catalog of historical meetings with detailed view modals and quick deletion.
- **Recordings & File Upload:** Upload pre-recorded audio files (`.wav`, `.mp3`, `.webm`, `.m4a`) for automatic transcription and indexing.
- **Global Knowledge Base (RAG):** Natural language cross-meeting search powered by Gemini with precise meeting references.

---

## 🛠️ Architecture & Tech Stack

```mermaid
graph TD
    User([User / Browser]) <-->|WebSockets 250ms chunks| FE[Frontend: Next.js + React 19]
    FE <-->|REST & WebSocket| BE[Backend API: FastAPI / Python 3.11]
    BE <-->|Persistent WebSocket Stream| STT[STT: Deepgram Nova-2 / Whisper]
    BE <-->|Q&A, Summaries & RAG| LLM[LLM: Google Gemini 3.5 Flash]
    BE <-->|Persistent Storage| DB[(SQLite: meetings.db)]
```

### 🎨 Frontend
- **Framework:** Next.js 16 (App Router, Turbopack, React 19, TypeScript)
- **Styling:** Tailwind CSS with modern dark/light system architecture
- **Realtime Audio:** Web Audio API & MediaRecorder streaming 250ms WebM/Opus slices over WebSocket

### ⚡ Backend
- **Framework:** FastAPI / Python 3.11 (Async / Uvicorn)
- **Realtime Server:** Persistent WebSockets with broadcast ConnectionManager
- **STT Engine:** Deepgram Nova-2 live streaming WebSocket (`websockets` library) + Whisper REST fallback
- **AI Intelligence:** Google Gemini (`gemini-3.5-flash`) REST API for Copilot Q&A, RAG, and executive summaries
- **Database:** SQLite with async thread-safe execution via `aiosqlite` pattern

---

## 📁 Project Structure

```
Meeting-Copilot/
├── api/
│   ├── CONTRACT.md           # WebSocket & REST API schema contract
│   └── types.ts              # Shared TypeScript data models
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   ├── routes.py     # Meeting CRUD, audio upload, export, search
│   │   │   └── websocket.py  # Live meeting WebSocket & STT streamer
│   │   ├── core/
│   │   │   └── config.py     # Pydantic environment settings
│   │   ├── db/
│   │   │   └── database.py   # SQLite connection & schema management
│   │   ├── models/
│   │   │   └── schemas.py    # Pydantic request/response schemas
│   │   └── services/
│   │       ├── copilot.py    # Q&A, action item detection, summary generation
│   │       ├── rag.py        # Cross-meeting semantic query engine
│   │       └── stt.py        # DeepgramLiveSession streaming & transcription
│   ├── tests/
│   │   └── test_api.py       # Pytest backend test suite (6 tests)
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   └── page.tsx      # Main application with multi-view navigation
│   │   ├── components/
│   │   │   ├── PastMeetingsView.tsx   # Historical meetings explorer
│   │   │   ├── KnowledgeBaseView.tsx  # Cross-meeting Gemini RAG search
│   │   │   └── AudioUploadView.tsx    # Audio file uploader & indexer
│   │   ├── hooks/
│   │   │   ├── useAudioRecorder.ts    # MediaRecorder live audio capture
│   │   │   └── useMeetingWebSocket.ts # Meeting WebSocket client
│   │   └── types/
│   │       └── meeting.ts             # Frontend TypeScript types
│   └── package.json
└── docker/                   # Dockerfiles and docker-compose setup
```

---

## 🚀 Getting Started

### Prerequisites
- **Node.js** >= 18.x
- **Python** >= 3.10
- API Keys:
  - **Google Gemini API Key** (`GEMINI_API_KEY`)
  - **Deepgram API Key** (`DEEPGRAM_API_KEY`)

### Configuration

Create a `.env` file in the `backend/` directory:

```env
HOST=0.0.0.0
PORT=8000
DEBUG=True
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000

# STT & LLM Configuration ("auto", "deepgram", "gemini", or "mock")
STT_PROVIDER=auto
DEEPGRAM_API_KEY=your_deepgram_api_key_here

LLM_PROVIDER=auto
GEMINI_API_KEY=your_gemini_api_key_here
```

### Running Locally

1. **Backend:**
   ```bash
   cd backend
   python -m venv ../.venv
   source ../.venv/bin/activate
   pip install -r requirements.txt
   uvicorn app.main:app --reload --port 8000
   ```

2. **Frontend:**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

3. Open **`http://localhost:3000`** in your browser.

### Running Tests

```bash
cd backend
PYTHONPATH=. ../.venv/bin/pytest tests/
```

---

## 📄 License

Distributed under the MIT License. See `LICENSE` for more information.
