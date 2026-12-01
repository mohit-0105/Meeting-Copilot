# 🎤 Voice Feature Documentation

This document explains how to **enable and use** the real‑time Speech‑to‑Text (STT) and Text‑to‑Speech (TTS) capabilities that were added to Meeting Copilot.

## Prerequisites
- **Windows 10/11** (or any OS with a modern Chromium‑based browser).
- **Google Chrome** or **Microsoft Edge** – these browsers implement the Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`).
- No external API keys are required; the feature relies purely on the browser’s built‑in speech engine.

## Quick Start (Development)
1. **Backend**
   ```powershell
   cd backend
   .\venv\Scripts\activate   # on Windows
   pip install -r requirements.txt
   uvicorn app.main:app --reload
   ```
2. **Frontend**
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```
3. Open the app at `http://localhost:3000`.

## Using the Voice UI
| UI Element | Action |
|------------|--------|
| **Start Microphone (Real Speech)** button | Grants microphone permission and begins live transcription. |
| **Speaker name selector** | Choose which participant the spoken words belong to (saved to the transcript). |
| **Auto‑TTS toggle** | When enabled, every Copilot answer is automatically spoken via the browser’s `speechSynthesis`. |
| **🔊 Speak** button (next to each answer) | Manually trigger TTS for that specific answer. |

## Browser Compatibility
- **Chrome / Edge (Windows/macOS)** – Fully supported.
- **Firefox** – Does **not** implement the Web Speech API. The UI will display a message: *"Browser speech recognition not supported in this browser. Please use Chrome or Edge."*.
- **Safari** – Uses the `webkitSpeechRecognition` prefix; works on macOS but may require user‑grant for microphone.

If the browser lacks support, the **Start Microphone** button will be disabled and the user sees the above message. No fallback to a remote service is provided because the goal is a zero‑API‑key solution.

## Troubleshooting
- **Microphone permission denied** – Ensure the site is allowed to use the microphone in the browser’s privacy settings.
- **No transcription appears** – Verify that the selected browser shows the microphone icon active; try re‑loading the page.
- **TTS not speaking** – Check the system volume and that the browser is not muted. In Chrome, you can test TTS in the console: `speechSynthesis.speak(new SpeechSynthesisUtterance('test'))`.

## Next Steps (Optional Enhancements)
- Add a fallback to a lightweight client‑side speech recognizer for Firefox.
- Persist the selected speaker name across page reloads using `localStorage`.
- Write automated browser‑based tests (e.g., Playwright) for the voice flow.

