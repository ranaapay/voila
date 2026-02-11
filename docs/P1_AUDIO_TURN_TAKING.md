# P1: Audio & Turn-Taking Changes

## Summary

Replaced energy-based voice activity detection with Silero VAD, fixed audio sample rate bugs causing high-pitched playback, added turn-taking coordination, and implemented full conversation recording with Cloudinary upload.

## Problems Solved

### 1. High-Pitched / Fast Audio Playback
**Root cause:** Freya TTS outputs raw PCM at **16kHz**, but the code assumed 24kHz everywhere. Writing WAV files with `setframerate(24000)` when the actual data is 16kHz causes 1.5x speedup and chipmunk-like pitch.

**Discovery:** A test API call to Freya TTS revealed that SSE events include `"sample_rate": 16000` metadata, and the audio data starts with `\x00\x00\x00\x00` (raw PCM), not `RIFF` (WAV).

### 2. Caller Interrupts Too Early
**Root cause:** Caller used `SILENCE_THRESHOLD = 15` (~300ms) vs support agent's 25 (~500ms). This caused the caller to start responding before the support agent finished speaking.

### 3. Crude Speech Detection
**Root cause:** Both agents used energy-based VAD (`RMS > 300`) which triggers on background noise and misses quiet speech patterns.

### 4. No Turn Coordination
**Root cause:** No overlap tracking, no post-silence buffering, no metrics collection for turn quality.

### 5. Conversation Not Fully Recorded
**Root cause:** Only individual TTS utterances were saved. The caller was killed by SIGTERM before reaching upload code, and only the caller's outgoing speech was uploaded (not the full two-sided conversation).

## Files Created

### `agents/shared/__init__.py`
Package init for shared utilities module.

### `agents/shared/constants.py`
Centralized audio constants used by both agents:
- `LIVEKIT_SAMPLE_RATE = 48000` (LiveKit AudioSource rate)
- `TTS_SAMPLE_RATE = 16000` (Freya TTS native output, confirmed from API)
- Frame settings, VAD thresholds, Silero parameters
- Eliminates all hardcoded values across both agents

### `agents/shared/turn_manager.py`
Turn-taking state machine with 4 states: `IDLE`, `OTHER_SPEAKING`, `POST_SILENCE`, `SELF_SPEAKING`.

Key behavior:
- 200ms post-silence wait after VAD `END_OF_SPEECH` before responding
- Combined with Silero's 550ms `min_silence_duration`, total gap is ~750ms
- Tracks overlaps, response times, and turn counts for telemetry
- Operates locally per-agent (no cross-process coordination)

## Files Modified

### `agents/caller_agent/tts_falai.py`
- Added `self.last_sample_rate: int = 16000` attribute to track API-reported sample rate
- SSE parsing now extracts `sample_rate` from event metadata
- Log output includes sample rate for debugging

### `agents/caller_agent/main.py`
Major refactor of the conversation loop:

**Imports & Setup:**
- Added `signal`, `VADEventType`, shared constants, `TurnManager`
- Added `self.conversation_audio` list and `self.tts_sample_rate` to `CallerAgent`

**VAD Replacement (was energy-based, now Silero):**
- Removed: `audio_buffer`, `is_agent_speaking`, `silence_frames`, `SILENCE_THRESHOLD`, energy calculation loop
- Added: Silero VAD load, `vad_stream`, background `feed_vad()` task
- Conversation loop now iterates over `VADEvent` objects instead of raw audio frames
- `START_OF_SPEECH` / `END_OF_SPEECH` events drive the conversation

**SIGTERM Handling:**
- `asyncio.get_running_loop().add_signal_handler(signal.SIGTERM, on_sigterm)` sets a shutdown event
- `feed_vad()` checks shutdown event and breaks early
- Main loop checks shutdown event at top of each iteration

**Recording & Upload:**
- `feed_vad()` collects ALL received frames into `conversation_audio` (full conversation at 48kHz)
- `finally` block saves conversation WAV locally and uploads to Cloudinary
- Previously only uploaded caller's TTS utterances (~21s); now uploads full conversation (~63s)
- All cleanup (metrics, recording, upload, disconnect) moved to `finally` block for reliability

**Sample Rate Fixes:**
- `process_wav_chunk()` raw PCM fallback uses `TTS_SAMPLE_RATE` (16kHz) instead of hardcoded 24000
- `speak()` updates `agent.tts_sample_rate` from `agent.tts.last_sample_rate` after each stream
- Debug audio saves use actual `tts_sample_rate`
- WAV header reading extracts real sample rate before stripping headers

### `agents/caller_agent/cloudinary_upload.py`
- `upload_session_recording()` now accepts `sample_rate` parameter (default 16000)
- `setframerate()` uses the passed parameter instead of hardcoded 24000

### `agents/support_agent/main.py`
Same refactor pattern as caller agent:

**Imports:**
- Added `silero`, `VADEventType`, shared constants, `TurnManager`, Cloudinary utilities
- Voice changed to `"zeynep"` (caller uses default `"alloy"`) for differentiation

**VAD Replacement:**
- Same Silero VAD pattern: load, stream, background `feed_vad()`, event loop
- Removed: `audio_buffer`, `is_caller_speaking`, `silence_frames`, `SILENCE_THRESHOLD`, `MIN_SPEECH_FRAMES`, `MAX_BUFFER_FRAMES`, energy calculation
- TTS resampling uses shared `TTS_SAMPLE_RATE` constant instead of local `TTS_SAMPLE_RATE = 24000`

**Recording & Upload (new):**
- `feed_vad()` collects received frames into `conversation_audio`
- `finally` block saves `conversation_{session_id}_responder.wav` locally
- Uploads full conversation to Cloudinary as `responder_conversation`

### `agents/support_agent/requirements.txt`
- Changed `livekit>=1.0.0` to `livekit-agents[silero]~=1.3` (includes Silero ONNX model)
- Added `numpy>=1.24.0`
- Support agent venv was recreated with Python 3.11 (Silero requires Python 3.10+)

## Architecture Decisions

1. **Silero VAD over energy-based:** Silero uses a neural network (ONNX) for speech detection. It handles noise, music, and varying volumes far better than RMS thresholding. The `END_OF_SPEECH` event includes accumulated speech frames, eliminating manual buffer management.

2. **200ms post-silence wait:** Conservative choice. Combined with Silero's 550ms min_silence_duration, total response gap is ~750ms. Prevents premature interruptions. Can be tuned down if latency becomes an issue.

3. **Full conversation recording vs. per-utterance:** Recording all received audio frames gives a complete picture of the conversation from each agent's perspective. Each agent records what it hears (the other side's speech at 48kHz LiveKit rate).

4. **SIGTERM handling:** The session manager sends SIGTERM to end conversations. Without handling it, the process dies before recording/uploading. The `finally` block + signal handler pattern ensures cleanup always runs.

5. **16kHz TTS rate:** Confirmed by API response metadata. Previously assumed 24kHz caused all audio to play 1.5x too fast. The `last_sample_rate` attribute on `FalAITTS` dynamically tracks what the API reports, future-proofing against model changes.

## Test Results

From the last test run (session `87c3624f`):

```
Turn metrics (caller):  {total_turns: 2, overlaps: 0, avg_response_time: 200.3ms}
Turn metrics (responder): {total_turns: 2, overlaps: 0, avg_response_time: 200.8ms}
```

- Silero VAD correctly detected speech start/end events
- TTS confirmed at `sample_rate=16000`
- Conversation recording saved locally (~63.7s)
- Cloudinary upload succeeded
- Zero overlaps detected
- Response times consistent at ~200ms (the post-silence wait)
