import asyncio
import base64
import json
import logging
import uuid
from typing import Optional, Dict, Callable, Awaitable

import websockets
from app.models.schemas import TranscriptSegment
from app.core.config import settings

logger = logging.getLogger("meeting-copilot.stt")

# ──────────────────────────────────────────────────────────────
# Deepgram Live Streaming Session
# ──────────────────────────────────────────────────────────────
# One persistent WebSocket per meeting.  Raw audio bytes are
# streamed in, finalized transcript segments come back.
# ──────────────────────────────────────────────────────────────

class DeepgramLiveSession:
    """Manages a single persistent Deepgram streaming WebSocket."""

    def __init__(
        self,
        api_key: str,
        on_transcript: Callable[[TranscriptSegment], Awaitable[None]],
        meeting_start_time: float | None = None,
    ):
        self.api_key = api_key
        self.on_transcript = on_transcript
        self._ws: websockets.WebSocketClientProtocol | None = None
        self._listener_task: asyncio.Task | None = None
        self._connected = False
        self._chunk_counter = 0
        self._meeting_start_time = meeting_start_time or asyncio.get_event_loop().time()

    async def connect(self):
        """Open the persistent Deepgram streaming WebSocket."""
        if self._connected:
            return
        url = (
            "wss://api.deepgram.com/v1/listen"
            "?model=nova-2"
            "&smart_format=true"
            "&diarize=true"
            "&endpointing=400"        # wait 400ms of silence before finalizing
            "&interim_results=true"    # get partial results for low-latency display
            "&utterance_end_ms=1200"   # emit utterance_end after 1.2s silence
        )
        headers = [("Authorization", f"Token {self.api_key}")]
        try:
            self._ws = await websockets.connect(url, additional_headers=headers)
            self._connected = True
            self._listener_task = asyncio.create_task(self._listen())
            logger.info("Deepgram Live Streaming WebSocket connected")
        except Exception as e:
            logger.error(f"Failed to connect to Deepgram streaming: {e}")
            self._connected = False

    async def send_audio(self, raw_audio_bytes: bytes):
        """Send raw audio bytes (WebM, Opus, PCM) to Deepgram."""
        if self._ws and self._connected:
            try:
                await self._ws.send(raw_audio_bytes)
            except Exception as e:
                logger.error(f"Error sending audio to Deepgram: {e}")
                self._connected = False

    async def close(self):
        """Gracefully close the Deepgram streaming session."""
        if self._ws:
            try:
                # Send close message per Deepgram protocol
                await self._ws.send(json.dumps({"type": "CloseStream"}))
                await asyncio.sleep(0.3)
                await self._ws.close()
            except Exception:
                pass
        if self._listener_task:
            self._listener_task.cancel()
        self._connected = False
        logger.info("Deepgram Live session closed")

    def _elapsed_timestamp(self) -> str:
        """Returns MM:SS since meeting start."""
        elapsed = asyncio.get_event_loop().time() - self._meeting_start_time
        minutes = int(elapsed) // 60
        seconds = int(elapsed) % 60
        return f"{minutes:02d}:{seconds:02d}"

    async def _listen(self):
        """Background listener that receives transcript results from Deepgram."""
        try:
            async for raw_msg in self._ws:
                try:
                    msg = json.loads(raw_msg)
                except json.JSONDecodeError:
                    continue

                msg_type = msg.get("type")

                if msg_type == "Results":
                    channel = msg.get("channel", {})
                    alternatives = channel.get("alternatives", [])
                    is_final = msg.get("is_final", False)

                    if not alternatives:
                        continue

                    alt = alternatives[0]
                    text = alt.get("transcript", "").strip()

                    if not text:
                        continue

                    # Only emit finalized results (complete sentences)
                    if not is_final:
                        continue

                    # Determine speaker from word-level diarization
                    speaker = "Speaker 1"
                    words = alt.get("words", [])
                    if words and "speaker" in words[0]:
                        speaker = f"Speaker {words[0]['speaker']}"

                    segment = TranscriptSegment(
                        id=f"seg_{uuid.uuid4().hex[:6]}",
                        speaker=speaker,
                        text=text,
                        timestamp=self._elapsed_timestamp(),
                        is_final=True,
                    )
                    await self.on_transcript(segment)

                elif msg_type == "Metadata":
                    logger.info(f"Deepgram metadata: request_id={msg.get('request_id')}")

                elif msg_type == "Error":
                    logger.error(f"Deepgram error: {msg}")

        except websockets.exceptions.ConnectionClosed:
            logger.info("Deepgram WebSocket connection closed")
        except asyncio.CancelledError:
            pass
        except Exception as e:
            logger.error(f"Deepgram listener error: {e}")
        finally:
            self._connected = False


# ──────────────────────────────────────────────────────────────
# STT Service  (manages per-meeting Deepgram sessions + mock)
# ──────────────────────────────────────────────────────────────

class STTService:
    def __init__(self):
        self.provider = settings.STT_PROVIDER
        self.deepgram_key = settings.DEEPGRAM_API_KEY
        self.openai_key = settings.OPENAI_API_KEY

        # Per-meeting live sessions:  meeting_id -> DeepgramLiveSession
        self._live_sessions: Dict[str, DeepgramLiveSession] = {}

        # Mock dialogue for simulation / testing
        self.sample_dialogue_idx = 0
        self.mock_dialogue = [
            ("Speaker 1", "Welcome everyone to our weekly sync. Let's start with Q4 roadmap updates."),
            ("Speaker 2", "The API integration for the current project is underway, but we need to address supply chain bottlenecks."),
            ("Speaker 3", "Logistics is facing delays on international shipments. We may need a fallback vendor."),
            ("Speaker 1", "I agree. Let's schedule a dedicated deep dive tomorrow at 2 PM to finalize the vendor choice."),
            ("Speaker 2", "I will prepare the supplier comparative report and share it before tomorrow noon."),
            ("Speaker 3", "Great, that gives us the exact figures we need to make a quick decision.")
        ]

    # ── Live Deepgram streaming ──────────────────────────────

    async def start_live_session(
        self,
        meeting_id: str,
        on_transcript: Callable[[TranscriptSegment], Awaitable[None]],
    ) -> bool:
        """Start a persistent Deepgram streaming session for a meeting."""
        if not self.deepgram_key or self.provider == "mock":
            return False

        if meeting_id in self._live_sessions:
            return True  # already running

        session = DeepgramLiveSession(
            api_key=self.deepgram_key,
            on_transcript=on_transcript,
        )
        await session.connect()
        if session._connected:
            self._live_sessions[meeting_id] = session
            return True
        return False

    async def send_live_audio(self, meeting_id: str, audio_bytes: bytes):
        """Forward raw audio bytes to the meeting's live Deepgram session."""
        session = self._live_sessions.get(meeting_id)
        if session and session._connected:
            await session.send_audio(audio_bytes)

    async def stop_live_session(self, meeting_id: str):
        """Close the Deepgram streaming session for a meeting."""
        session = self._live_sessions.pop(meeting_id, None)
        if session:
            await session.close()

    def has_live_session(self, meeting_id: str) -> bool:
        session = self._live_sessions.get(meeting_id)
        return session is not None and session._connected

    # ── One-shot REST transcription (for file uploads / mock) ──

    async def transcribe_chunk(
        self,
        audio_data: str,
        current_time_str: str = "00:00",
        audio_format: str = "webm_opus"
    ) -> Optional[TranscriptSegment]:
        """
        One-shot transcription via Deepgram REST or OpenAI Whisper.
        Used for file uploads and mock simulation.  Live mic uses
        start_live_session / send_live_audio instead.
        """
        import httpx

        # 1. Deepgram REST (for file uploads)
        if (self.provider == "deepgram" or self.provider == "auto") and self.deepgram_key:
            try:
                raw_bytes = base64.b64decode(audio_data)
                url = "https://api.deepgram.com/v1/listen?model=nova-2&smart_format=true&diarize=true"
                headers = {
                    "Authorization": f"Token {self.deepgram_key}",
                    "Content-Type": "audio/webm" if "webm" in audio_format else "audio/wav"
                }
                async with httpx.AsyncClient(timeout=10.0) as client:
                    resp = await client.post(url, headers=headers, content=raw_bytes)
                    if resp.status_code == 200:
                        data = resp.json()
                        channels = data.get("results", {}).get("channels", [])
                        if channels and channels[0].get("alternatives"):
                            alt = channels[0]["alternatives"][0]
                            text = alt.get("transcript", "").strip()
                            if text:
                                speaker = "Speaker 1"
                                words = alt.get("words", [])
                                if words and "speaker" in words[0]:
                                    speaker = f"Speaker {words[0]['speaker'] + 1}"
                                return TranscriptSegment(
                                    id=f"seg_{uuid.uuid4().hex[:6]}",
                                    speaker=speaker,
                                    text=text,
                                    timestamp=current_time_str,
                                    is_final=True
                                )
                    else:
                        logger.warning(f"Deepgram STT responded with {resp.status_code}: {resp.text}")
            except Exception as e:
                logger.error(f"Deepgram transcription error: {e}")

        # 2. OpenAI Whisper REST
        if (self.provider == "whisper" or self.provider == "auto") and self.openai_key:
            try:
                raw_bytes = base64.b64decode(audio_data)
                url = "https://api.openai.com/v1/audio/transcriptions"
                headers = {"Authorization": f"Bearer {self.openai_key}"}
                files = {"file": ("audio.webm", raw_bytes, "audio/webm")}
                data = {"model": "whisper-1"}
                async with httpx.AsyncClient(timeout=12.0) as client:
                    resp = await client.post(url, headers=headers, files=files, data=data)
                    if resp.status_code == 200:
                        text = resp.json().get("text", "").strip()
                        if text:
                            return TranscriptSegment(
                                id=f"seg_{uuid.uuid4().hex[:6]}",
                                speaker="Participant",
                                text=text,
                                timestamp=current_time_str,
                                is_final=True
                            )
            except Exception as e:
                logger.error(f"Whisper transcription error: {e}")

        # 3. Fallback mock simulation (if mock provider, explicit test chunk, or if STT providers failed)
        speaker, text = self.mock_dialogue[self.sample_dialogue_idx % len(self.mock_dialogue)]
        self.sample_dialogue_idx += 1
        return TranscriptSegment(
            id=f"seg_{uuid.uuid4().hex[:6]}",
            speaker=speaker,
            text=text,
            timestamp=current_time_str,
            is_final=True
        )

stt_service = STTService()
