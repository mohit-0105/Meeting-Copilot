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

Open `http://localhost:3000` in Chrome or Edge. Click **Start Microphone (Real Speech)** and allow microphone access to begin transcribing.

## Running Tests

```bash
cd backend
pytest
```

## Notes

- See [`docs/VOICE.md`](docs/VOICE.md) for browser compatibility details and troubleshooting microphone or TTS issues.
- Optional provider keys (`GEMINI_API_KEY`, `OPENAI_API_KEY`, `DEEPGRAM_API_KEY`) can be configured via a `.env` file in `backend/`, though none are required for local use.

## License

MIT
