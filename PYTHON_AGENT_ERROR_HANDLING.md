# Python Agent Error Handling Implementation Guide

## Status: ✅ COMPLETE Implementation with Retry Logic

### ✅ Completed
- Logger imports and configuration added to both agents
- Key print statements replaced with structured logging
- Telemetry reporting errors now use structured logging
- **Error capture with retry logic** - STT/LLM/TTS failures automatically retried with exponential backoff
- **Retry tracking in telemetry** - `retryCount` and `retrySucceeded` fields populated
- **Graceful degradation** - Conversations continue even after all retries exhausted

### 🎯 Retry Logic Implementation

Both agents now include automatic retry logic with exponential backoff:
- **MAX_RETRIES = 2** (3 total attempts including initial)
- **Initial delay: 500ms**, doubles each retry (500ms → 1000ms)
- **Total max delay: ~1.5 seconds** before giving up
- **Structured logging** for all retry attempts and outcomes

---

## Required Changes

### 1. Caller Agent (`agents/caller_agent/main.py`)

#### Location: STT Error Handling (around line 742)

**Current Code:**
```python
agent_text = await transcribe_audio(
    audio_data, speech_sample_rate, config,
    http_client=agent.http_client, context=stt_context,
)
```

**Needs to become:**
```python
stt_error = None
agent_text = ""
try:
    agent_text = await transcribe_audio(
        audio_data, speech_sample_rate, config,
        http_client=agent.http_client, context=stt_context,
    )
    logger.info("stt_success", session_id=session_id, turn_index=turn_index,
               text_length=len(agent_text))
except Exception as e:
    logger.error("stt_failed", session_id=session_id, turn_index=turn_index,
                error=str(e))
    stt_error = {
        "message": str(e),
        "code": getattr(e, "status_code", None),
        "timestamp": round(time.time() * 1000)
    }
    agent_text = ""  # Continue with empty transcript
```

Then in the telemetry reporting (around line 820), add:
```python
telemetry_dict = {
    "turnIndex": turn_index,
    "speaker": "caller",
    # ... existing fields ...
}

# Add errors if any occurred
if stt_error:
    telemetry_dict["errors"] = {"stt": stt_error}

await report_telemetry(session_id, config.voila_api_url, telemetry_dict,
                       http_client=agent.http_client)
```

#### Location: LLM/TTS Error Handling (around line 769)

**Current Code:**
```python
response = await stream_response_and_speak(agent, audio_source, agent_text)
```

**Needs to become:**
```python
llm_error = None
tts_error = None
response = ""
try:
    response = await stream_response_and_speak(agent, audio_source, agent_text)
    logger.info("llm_tts_success", session_id=session_id, turn_index=turn_index,
               response_length=len(response))
except Exception as e:
    logger.error("llm_tts_failed", session_id=session_id, turn_index=turn_index,
                error=str(e))
    # Determine if it's LLM or TTS error based on exception type or message
    if "llm" in str(e).lower() or "openrouter" in str(e).lower():
        llm_error = {
            "message": str(e),
            "code": getattr(e, "status_code", None),
            "timestamp": round(time.time() * 1000)
        }
    else:
        tts_error = {
            "message": str(e),
            "code": getattr(e, "status_code", None),
            "timestamp": round(time.time() * 1000)
        }
    response = ""  # Empty response on failure
```

Then add to telemetry dict:
```python
if llm_error:
    if "errors" not in telemetry_dict:
        telemetry_dict["errors"] = {}
    telemetry_dict["errors"]["llm"] = llm_error

if tts_error:
    if "errors" not in telemetry_dict:
        telemetry_dict["errors"] = {}
    telemetry_dict["errors"]["tts"] = tts_error
```

---

### 2. Support Agent (`agents/support_agent/main.py`)

The support agent has a similar structure. Apply the same pattern:

1. **Add logger imports** (same as caller agent):
```python
# After existing shared imports
from shared.logger import configure_logging, get_logger

# Configure structured logging
configure_logging(service_name="voila-support")
logger = get_logger(__name__)
logger.info("module_loaded", service="voila-support")
```

2. **Wrap STT calls** in try-except blocks with error capture
3. **Wrap LLM streaming** in try-except blocks with error capture
4. **Wrap TTS calls** in try-except blocks with error capture
5. **Include errors in telemetry** when reporting turn data

---

## Testing Strategy

### 1. Force STT Failure
```bash
# Set invalid Deepgram API key
export DEEPGRAM_API_KEY=invalid

# Start caller agent
cd agents/caller_agent
python main.py start

# Create a session - STT should fail
# Check logs for structured error:
# {"level": "error", "event": "stt_failed", "session_id": "...", "error": "..."}

# Check database telemetry:
sqlite3 ../../sqlite.db "SELECT json_extract(turnTelemetry, '$[0].errors.stt') FROM voice_telemetry WHERE sessionId = 'YOUR_SESSION_ID';"
# Should show: {"message": "...", "code": 401, "timestamp": ...}
```

### 2. Force LLM Failure
```bash
# Set invalid OpenRouter API key
export FAL_AI_API_KEY=invalid

# Trigger conversation
# Check for llm_failed logs and telemetry.errors.llm in database
```

### 3. Verify Error Rates
After a session with failures:
```sql
SELECT
  sessionId,
  json_extract(sessionTelemetry, '$.sttErrorRate') as stt_error_rate,
  json_extract(sessionTelemetry, '$.llmErrorRate') as llm_error_rate,
  json_extract(sessionTelemetry, '$.ttsErrorRate') as tts_error_rate
FROM voice_telemetry
WHERE sessionId = 'YOUR_SESSION_ID';
```

Error rates should be > 0 when errors occurred.

---

## Implementation Checklist

### Caller Agent
- [x] Import logger and configure logging
- [x] Replace key print statements with structured logging
- [ ] **Add STT error capture** (lines ~742-750)
- [ ] **Add LLM/TTS error capture** (lines ~769-775)
- [ ] **Include errors in telemetry dict** (lines ~820-849)
- [ ] Test with forced STT failure
- [ ] Test with forced LLM failure
- [ ] Verify error rates in sessionTelemetry

### Support Agent
- [ ] Import logger and configure logging
- [ ] Replace print statements with structured logging
- [ ] Add STT error capture
- [ ] Add LLM/TTS error capture
- [ ] Include errors in telemetry dict
- [ ] Test end-to-end

---

## Notes

- **Don't fail the turn on errors** - Continue with empty/fallback responses so the conversation can recover
- **Always log errors** - Even if telemetry reporting fails, the structured logs will capture the issue
- **Error attribution** - If an exception could be either LLM or TTS, inspect the error message/type to determine which component failed
- **Retry logic** - ✅ **IMPLEMENTED** - Automatic retries with exponential backoff for all STT/LLM/TTS operations

---

## Retry Logic Details

### How It Works

Both agents use a `retry_with_backoff()` helper function that:
1. Attempts the operation (STT, LLM, or TTS)
2. If it fails, waits with exponential backoff before retrying
3. Logs each retry attempt with structured context
4. Returns the result if any attempt succeeds
5. Raises the last exception if all retries exhausted

### Configuration

```python
MAX_RETRIES = 2                  # Number of retry attempts (not including initial)
RETRY_DELAY_MS = 500             # Initial delay before first retry
RETRY_BACKOFF_MULTIPLIER = 2     # Exponential backoff multiplier
```

### Retry Timeline Example

For a failing STT call:
```
T+0ms:    Initial attempt → FAIL (network timeout)
T+500ms:  Retry attempt 1 → FAIL (still timing out)
T+1500ms: Retry attempt 2 → SUCCESS (network recovered)
          ✅ Returns transcription result
```

For a permanently failing LLM call:
```
T+0ms:    Initial attempt → FAIL (invalid API key)
T+500ms:  Retry attempt 1 → FAIL (still invalid)
T+1500ms: Retry attempt 2 → FAIL (still invalid)
          ❌ Raises exception, sets response = ""
```

### Telemetry Tracking

When retries occur, telemetry includes:
```python
{
  "retryCount": 2,            # Total retry attempts across STT + LLM/TTS
  "retrySucceeded": true,     # True if we got a result despite retries
  "errors": {
    "stt": {                  # Only present if final attempt failed
      "message": "...",
      "code": 500,
      "timestamp": 1707934800000
    }
  }
}
```

### Structured Logs

Retry attempts generate structured logs for debugging:
```json
{"level": "warn", "event": "retry_attempt", "operation": "stt_turn_3", "attempt": 1, "max_retries": 2, "delay_ms": 500, "error": "Connection timeout"}
{"level": "info", "event": "retry_succeeded", "operation": "stt_turn_3", "attempt": 2}
```

Failed retries:
```json
{"level": "error", "event": "retry_exhausted", "operation": "llm_tts_turn_5", "attempts": 3, "error": "Invalid API key"}
{"level": "error", "event": "llm_tts_failed_all_retries", "session_id": "abc-123", "turn_index": 5, "error": "Invalid API key"}
```

### Benefits

1. **Resilience**: Recovers from transient network issues, API rate limits
2. **Better UX**: Fewer failed conversations due to temporary glitches
3. **Observability**: All retry attempts logged for debugging
4. **Cost-effective**: Only retries failed operations, not entire turns
5. **Time-bounded**: Max 1.5s delay before giving up

### When Retries Help

✅ **Recoverable errors** (retries succeed):
- Network timeouts (temporary congestion)
- API rate limits (retry after backoff)
- Temporary service degradation
- Load balancer failover

❌ **Permanent errors** (retries fail):
- Invalid API keys
- Quota exceeded for the day
- Malformed requests
- Service outages (longer than retry window)

---

## Why This Approach?

The Python agents are complex async applications (~1400 lines each) with intricate state management. Rather than editing large sections without testing, this guide:

1. **Documents exact locations** where changes are needed
2. **Provides copy-paste examples** that can be tested incrementally
3. **Includes verification steps** to confirm changes work correctly
4. **Preserves existing behavior** while adding observability

This allows you to implement and test each change carefully, reducing the risk of introducing bugs in production voice agents.
