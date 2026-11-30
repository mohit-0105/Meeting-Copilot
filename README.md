# Meeting Copilot

A real-time meeting assistant that transcribes live speech, extracts action items, answers questions about the ongoing discussion, and exports meeting notes.

Works out of the box with zero external API keys using the browser's built-in Web Speech API (Chrome / Edge) for speech-to-text and text-to-speech, backed by a FastAPI + SQLite server.

## Features

- **Live Transcription:** Captures microphone input via the Web Speech API (`SpeechRecognition`) and streams transcript segments over WebSockets in real time.
- **In-Meeting Q&A Copilot:** Ask questions about anything discussed so far in the meeting, with optional Text-to-Speech (`speechSynthesis`) playback for answers.
- **Action Item Tracking:** Automatically detects action items from the transcript and lets you toggle their completion status.
- **Meeting Summary & Export:** Generates a summary when a meeting ends and exports notes as Markdown or HTML.
- **Configurable Speaker Identity:** Set and persist your speaker name locally in the browser.

## Tech Stack

- **Frontend:** Next.js 16 (React 19, TypeScript), Tailwind CSS, Web Speech API, WebSockets
- **Backend:** FastAPI, Uvicorn, Pydantic, SQLite
- **Testing:** Pytest (`backend/tests`)

## Project Structure

```text
Meeting-Copilot/
├── api/                  # Shared API contract (CONTRACT.md) and TypeScript types
├── architecture/         # System design notes
├── backend/
│   ├── app/
│   │   ├── api/          # REST routes and WebSocket handler
│   │   ├── core/         # Settings and configuration
│   │   ├── models/       # Pydantic schemas
│   │   └── services/     # Transcript storage, action item detection, copilot logic
│   └── tests/            # Backend API tests
├── docs/
│   └── VOICE.md          # Browser speech recognition & TTS setup notes
├── frontend/
│   └── src/
│       ├── app/          # Main meeting UI
│       ├── hooks/        # WebSocket and speech recognition hooks
│       └── types/        # Frontend TypeScript interfaces
└── docker-compose.yml
```

## Getting Started

### Prerequisites

- **Node.js** >= 18
- **Python** >= 3.10
- **Chrome** or **Microsoft Edge** (for live microphone speech recognition)

### 1. Clone the repository

```bash
git clone https://github.com/mohit-0105/Meeting-Copilot.git
cd Meeting-Copilot
```

### 2. Start the backend

```bash
cd backend
python -m venv venv

# Windows (PowerShell)
.\venv\Scripts\activate
# macOS / Linux
source venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload
```

The API server runs at `http://localhost:8000` (interactive docs at `http://localhost:8000/docs`).

### 3. Start the frontend

In a separate terminal:

```bash
cd frontend
npm install
npm run dev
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

## Notes

- See [`docs/VOICE.md`](docs/VOICE.md) for browser compatibility details and troubleshooting microphone or TTS issues.
- Optional provider keys (`GEMINI_API_KEY`, `OPENAI_API_KEY`, `DEEPGRAM_API_KEY`) can be configured via a `.env` file in `backend/`, though none are required for local use.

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
