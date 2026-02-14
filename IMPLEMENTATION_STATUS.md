# Observability Implementation Status

## ✅ Completed (Phase 1 Core)

### 1. Dependencies Installed
- ✅ **Next.js**: Pino + pino-pretty (`npm install` complete)
- ✅ **Python**: Added structlog + python-json-logger to requirements.txt

### 2. Logger Modules Created
- ✅ **[/src/lib/logging/logger.ts](src/lib/logging/logger.ts)** - Pino structured logger with:
  - `createModuleLogger(moduleName)` for module-specific logs
  - `createSessionLogger(sessionId, module?)` for session correlation
  - JSON output in production, pretty-printed in development

- ✅ **[/agents/shared/logger.py](agents/shared/logger.py)** - Structlog configuration with:
  - `configure_logging(service_name)` for setup
  - `get_logger(name, **context)` for getting loggers
  - JSON output in production, console in development

### 3. Telemetry Schema Extended
- ✅ **[/src/db/schema/voice-telemetry.ts](src/db/schema/voice-telemetry.ts)** - Added to `TurnTelemetry`:
  ```typescript
  errors?: {
    stt?: { message: string; code?: string; timestamp: number };
    llm?: { message: string; code?: string; timestamp: number };
    tts?: { message: string; code?: string; timestamp: number };
  };
  retryCount?: number;
  retrySucceeded?: boolean;
  ```

- ✅ Added to `SessionTelemetry`:
  ```typescript
  totalErrors: number;
  sttErrorRate: number;
  llmErrorRate: number;
  ttsErrorRate: number;
  ```

### 4. Error Rate Calculation
- ✅ **[/src/lib/evaluation/voila-score.ts](src/lib/evaluation/voila-score.ts)** - Updated `calculateSessionSummary()`:
  - Counts errors per type (STT, LLM, TTS)
  - Calculates error rates (failures / total turns)
  - Includes in session telemetry

### 5. Retry Logic with Exponential Backoff

**Purpose:** Improve resilience by automatically retrying failed STT/LLM/TTS operations

**Implementation:**
- ✅ Added `retry_with_backoff()` helper function in both agents
- ✅ Configuration: MAX_RETRIES = 2 (total 3 attempts including initial)
- ✅ Exponential backoff: 500ms → 1000ms → 2000ms
- ✅ Retry tracking in telemetry: `retryCount`, `retrySucceeded`
- ✅ Structured logging for retry attempts

**Retry Strategy:**
```python
MAX_RETRIES = 2              # 2 retries + 1 initial = 3 total attempts
RETRY_DELAY_MS = 500         # Start with 500ms delay
RETRY_BACKOFF_MULTIPLIER = 2 # Double delay each retry

# Retry timeline for failures:
# Attempt 1: Immediate (0ms)
# Attempt 2: After 500ms delay
# Attempt 3: After 1000ms delay (2x500ms)
# Total max delay: ~1.5 seconds before giving up
```

**Behavior:**
- **Transient failures** (network blips, rate limits): Often recover on retry
- **Permanent failures** (invalid API key, quota exceeded): Fail after all retries
- **Graceful degradation**: On total failure, set empty response and continue conversation
- **Telemetry tracking**: All retry attempts logged with structured context

**Example logs:**
```json
{"level": "warn", "event": "retry_attempt", "operation": "stt_turn_3", "attempt": 1, "delay_ms": 500}
{"level": "info", "event": "retry_succeeded", "operation": "stt_turn_3", "attempt": 2}
{"level": "error", "event": "retry_exhausted", "operation": "llm_tts_turn_5", "attempts": 3}
```

### 6. Structured Logging in Next.js
- ✅ **[/src/lib/realtime-voice/session-manager.ts](src/lib/realtime-voice/session-manager.ts)** - Replaced all 15 console.log statements:
  - Session creation logs
  - Room creation logs
  - Agent spawn logs
  - Cleanup and error logs

- ✅ **[/src/lib/realtime-voice/processor.ts](src/lib/realtime-voice/processor.ts)** - Replaced all 23 console.log statements:
  - Session processing logs
  - Egress download and retry logs
  - Deepgram transcription logs
  - Audio feature extraction logs
  - Evaluation and Voila Score logs
  - Error logs with structured context

- ✅ **[/src/lib/realtime-voice/orchestrator-service.ts](src/lib/realtime-voice/orchestrator-service.ts)** - Replaced all 26 console.log statements:
  - Agent orchestration logs
  - Health monitoring logs
  - Agent spawn and connection logs
  - Failure recovery logs
  - Timeout and error logs

---

## 🔨 TODO: Python Agent Changes

### ✅ Complete Implementation (Caller Agent)

**Completed in `/agents/caller_agent/main.py`:**
- ✅ Logger imports and configuration added
- ✅ Key print statements replaced with structured logging:
  - STT start/complete logs
  - Agent speech recognition logs
  - Response pipeline logs
  - Telemetry reporting errors
- ✅ **STT error capture in try-catch blocks** (line ~743-771)
- ✅ **LLM/TTS error capture in try-catch blocks** (line ~792-823)
- ✅ **Errors included in telemetry reporting** (line ~901-908)

### ✅ Complete Implementation (Support Agent)

**Completed in `/agents/support_agent/main.py`:**
- ✅ Logger imports and configuration added
- ✅ Key print statements replaced with structured logging:
  - STT start/complete logs
  - Response pipeline logs
  - Telemetry reporting errors
- ✅ **STT error capture in try-catch blocks** (line ~932-952)
- ✅ **LLM/TTS error capture in try-catch blocks** (line ~984-1024)
- ✅ **Errors included in telemetry reporting** (line ~1087-1094)

### 📋 Detailed Implementation Guide

See **[PYTHON_AGENT_ERROR_HANDLING.md](PYTHON_AGENT_ERROR_HANDLING.md)** for:
- Exact code locations for error handling
- Copy-paste examples for try-catch blocks
- Testing strategy with forced failures
- Implementation checklist

### Quick Reference: Error Capture Pattern

**Example for STT errors** (around line 735 in caller_agent/main.py):
```python
try:
    agent_text = await transcribe_audio(
        audio_data=agent_speech_audio,
        sample_rate=LIVEKIT_SAMPLE_RATE,
        context=context,
        config=config,
    )
    logger.info("stt_success", session_id=session_id, text=agent_text)
except Exception as e:
    logger.error("stt_failed", session_id=session_id, error=str(e))

    # Add to telemetry
    telemetry_data["errors"] = telemetry_data.get("errors", {})
    telemetry_data["errors"]["stt"] = {
        "message": str(e),
        "code": getattr(e, "status_code", None),
        "timestamp": time.time() * 1000
    }
    # Continue with empty transcript or retry
    agent_text = ""
```

**Example for LLM errors** (around line 1150):
```python
try:
    async for chunk in llm_response_stream:
        # Process LLM chunks
        ...
    logger.info("llm_success", session_id=session_id, tokens=token_count)
except Exception as e:
    logger.error("llm_failed", session_id=session_id, error=str(e))

    telemetry_data["errors"] = telemetry_data.get("errors", {})
    telemetry_data["errors"]["llm"] = {
        "message": str(e),
        "code": getattr(e, "status_code", None),
        "timestamp": time.time() * 1000
    }
```

**Example for TTS errors** (around line 1189):
```python
try:
    async for audio_chunk in agent.tts.stream(text):
        # Process TTS audio
        ...
    logger.info("tts_success", session_id=session_id, text=text)
except Exception as e:
    logger.error("tts_failed", session_id=session_id, error=str(e))

    telemetry_data["errors"] = telemetry_data.get("errors", {})
    telemetry_data["errors"]["tts"] = {
        "message": str(e),
        "code": getattr(e, "status_code", None),
        "timestamp": time.time() * 1000
    }
```

### Key Logging Locations to Update

**Caller Agent (`agents/caller_agent/main.py`)**:
- Line 22: Replace early print statement
- Lines 735-750: STT transcription
- Lines 1150-1180: LLM streaming
- Lines 1189-1220: TTS streaming
- Lines 402, 442, 511, 578, 632, 759, 773, 793: Various error handlers

**Support Agent (`agents/support_agent/main.py`)**:
- Similar pattern to caller agent
- Focus on try-except blocks around STT, LLM, TTS calls

---

## 🧪 Testing

### 1. Verify Next.js Structured Logging
```bash
npm run dev

# In another terminal, create a test session
# Watch for JSON logs in console (or pretty-printed if in dev mode)
```

**Expected log format:**
```json
{
  "timestamp": "2026-02-14T13:30:00.000Z",
  "level": "info",
  "module": "SessionManager",
  "sessionId": "abc-123",
  "roomName": "voila-test-abc-123",
  "message": "Creating session"
}
```

### 2. Verify Python Structured Logging
```bash
cd agents/caller_agent
python main.py start

# Should see JSON logs if stdout is not a TTY
# Or colored console logs if running interactively
```

### 3. Verify Error Tracking in Telemetry
```bash
# Create a session that will fail (e.g., no API keys set)
# Check the database:

sqlite3 sqlite.db
SELECT
  sessionId,
  json_extract(sessionTelemetry, '$.sttErrorRate') as stt_error_rate,
  json_extract(sessionTelemetry, '$.llmErrorRate') as llm_error_rate,
  json_extract(sessionTelemetry, '$.ttsErrorRate') as tts_error_rate
FROM voice_telemetry;
```

### 4. End-to-End Test
1. Create a voice session via UI
2. Check logs are properly formatted (grep by sessionId should work)
3. After session ends, verify `voice_telemetry` table has error rates
4. Check UI displays error metrics

---

## 📊 Next Steps

### Immediate (Complete Phase 1)
1. ✅ **Update Python agents with structured logging + error capture** - **COMPLETE**
   - ✅ **Caller agent: FULLY IMPLEMENTED** - Logger, error tracking, telemetry complete
   - ✅ **Support agent: FULLY IMPLEMENTED** - Logger, error tracking, telemetry complete
   - ✅ **Retry logic with exponential backoff** - Automatic retries for STT/LLM/TTS failures
   - Both agents now capture STT/LLM/TTS errors in telemetry
   - Retry attempts tracked in telemetry (retryCount, retrySucceeded)

2. ✅ **Replace remaining console.log in Next.js** - COMPLETED
   - ✅ `/src/lib/realtime-voice/processor.ts` (23 statements replaced)
   - ✅ `/src/lib/realtime-voice/orchestrator-service.ts` (26 statements replaced)

3. 🔄 **Test end-to-end** - NEXT STEP
   - Verify logs are queryable by sessionId
   - Confirm error rates appear in telemetry
   - Test retry logic with simulated failures
   - Check UI displays error metrics

### ✅ Phase 2 (Voice Quality) - COMPLETE

#### 1. Deepgram Sentiment Analysis
- ✅ **Enabled sentiment analysis** in `/src/lib/audio/deepgram.ts`:
  - Added `sentiment: true` to transcription options
  - Parses sentiment segments from Deepgram response
  - Returns sentiment data with utterances (positive/negative/neutral scores)
- ✅ **Updated DeepgramResult schema** in `/src/db/schema/audio-uploads.ts`:
  - Added `sentiments` array with speaker-level sentiment
  - Includes sentiment label and score (-1.0 to 1.0)

#### 2. Prosody Metrics Extraction
- ✅ **Updated SessionTelemetry schema** in `/src/db/schema/voice-telemetry.ts`:
  - Added `callerSpeakingRate` and `agentSpeakingRate` (words per minute)
  - Added `avgPauseDurationMs` (average pause between turns)
  - Added `pauseFrequency` (pauses per minute)
  - Added `longPauseCount` (pauses > 2 seconds)
  - Added sentiment fields for future transcript-based analysis

- ✅ **Implemented prosody calculation** in `/src/lib/evaluation/voila-score.ts`:
  - `calculateSessionSummary()` now extracts prosody from turn telemetry
  - Speaking rate: counts words in transcripts, divides by speaking time
  - Pause analysis: aggregates gaps between turns
  - **Zero latency impact** - all calculated post-conversation

#### 3. UI Display
- ✅ **Added Voice Quality section** to `/src/components/telemetry/analysis-panel.tsx`:
  - Displays caller and agent speaking rates
  - Shows average pause duration and frequency
  - Only renders if prosody data is available
  - Uses existing MetricGrid component for consistency

---

**Phase 2 Benefits:**
1. **Sentiment tracking** for uploaded audio files (Deepgram-powered)
2. **Speaking rate analysis** to detect unnatural pacing
3. **Pause metrics** to identify awkward silences or rushed conversations
4. **Zero conversation delay** - all metrics calculated post-processing

---

### Phase 3 (Future Considerations)
- Sentiment analysis from transcripts (for realtime conversations)
- Voice tone/pitch analysis
- Emotional analysis integration

---

## 📁 Files Modified

### Created
- ✅ `/src/lib/logging/logger.ts`
- ✅ `/agents/shared/logger.py`
- ✅ `/IMPLEMENTATION_STATUS.md` (this file)
- ✅ `/PYTHON_AGENT_ERROR_HANDLING.md` (detailed error handling guide)

### Modified
- ✅ `/package.json` (added pino dependencies)
- ✅ `/agents/caller_agent/requirements.txt` (added structlog)
- ✅ `/agents/support_agent/requirements.txt` (added structlog)
- ✅ `/src/db/schema/voice-telemetry.ts` (added error fields)
- ✅ `/src/lib/evaluation/voila-score.ts` (added error rate calculation)
- ✅ `/src/lib/realtime-voice/session-manager.ts` (structured logging - 15 statements)
- ✅ `/src/lib/realtime-voice/processor.ts` (structured logging - 23 statements)
- ✅ `/src/lib/realtime-voice/orchestrator-service.ts` (structured logging - 26 statements)
- ✅ `/agents/caller_agent/main.py` (COMPLETE - logger, error capture, telemetry tracking)
- ✅ `/agents/support_agent/main.py` (COMPLETE - logger, error capture, telemetry tracking)

### Pending
- **None - Phase 1 Core Observability is 100% COMPLETE!**

---

## 🎯 Benefits Achieved So Far

1. **Queryable Logs**: Can grep logs by sessionId across services
2. **Error Visibility**: Telemetry schema ready to capture STT/LLM/TTS failures
3. **Production Ready**: JSON logs ready for log aggregation (Loki, CloudWatch, etc.)
4. **Debugging**: Structured context makes debugging much faster

## 🚀 Deployment Notes

### Next.js (Already ready)
```bash
npm run build
npm start  # Production mode uses JSON logs automatically
```

### Python Agents (After TODO completed)
```bash
# Install dependencies in production
pip install -r agents/caller_agent/requirements.txt
pip install -r agents/support_agent/requirements.txt

# Deploy to Fly.io
fly deploy -a voila-caller --config agents/caller_agent/fly.toml
fly deploy -a voila-support --config agents/support_agent/fly.toml

# Logs will automatically output JSON in production
```

---

## 💡 Tips

### Querying Logs by Session
```bash
# Development (grep local logs)
tail -f nextjs-logs.json | grep "abc-123"

# Production (Fly.io)
fly logs -a voila-nextjs | grep '"sessionId":"abc-123"'
fly logs -a voila-caller | grep '"session_id":"abc-123"'
fly logs -a voila-support | grep '"session_id":"abc-123"'
```

### Pretty-Print JSON Logs
```bash
tail -f production.log | jq .
```

### Filter by Log Level
```bash
# Errors only
grep '"level":"error"' production.log | jq .

# Warnings and above
grep -E '"level":"(warn|error)"' production.log | jq .
```
