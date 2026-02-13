# Voice Conversation Quality — Analysis & Fix Plan

**Date**: 2026-02-13
**Based on**: Latest test run logs (19:47-19:50 UTC)
**Branch**: main (after merging fix/stt-quality)

---

## Current Architecture

```
┌──────────────┐     LiveKit Room      ┌──────────────────┐
│ Caller Agent │ ◄──── audio ────────► │ Responder Agent  │
│  (Python)    │                        │   (Python)       │
│              │ ──── data channel ──►  │                  │
│              │ ◄──── data channel ──  │                  │
└──────┬───────┘                        └────────┬─────────┘
       │                                         │
       │  POST /api/realtime/agent/transcript     │
       └────────────────┬────────────────────────┘
                        ▼
              ┌─────────────────┐
              │  Next.js App    │
              │  (Voila API)    │
              │  ── SSE ──►  UI │
              └─────────────────┘
```

### Per-turn pipeline (both agents)
```
Other agent's TTS audio
  → LiveKit room → AudioStream
  → Silero VAD (detect speech start/end)
  → Freya STT (fal.ai whisper-trt) → raw text
  → Gemini 2.0 Flash STT correction → corrected text
  → OpenAI GPT-4o (streaming) → LLM response tokens
  → Sentence boundary detection → split into sentences
  → Freya TTS (fal.ai) per sentence → audio chunks
  → Resample 16kHz→48kHz → LiveKit AudioSource → room
```

### Current LLM providers
- **Response generation**: OpenAI GPT-4o direct (`api.openai.com`)
- **STT correction**: Gemini 2.0 Flash (`generativelanguage.googleapis.com`)
- **STT**: Freya (fal.ai whisper-trt)
- **TTS**: Freya (fal.ai `freya-mypsdi253hbk/freya-tts/stream`)

---

## Issues Found

### 1. Sentence-Level TTS Creates Audio Gaps (P0 — Root Cause)

**What happens**: Each LLM response is split at sentence boundaries (`.!?`) and comma boundaries (`,;:` when buffer > 25 chars). Each sentence fragment gets its own TTS API call. Between calls, there's a 0.5-2s gap while the next HTTP request completes.

**Example from logs** (responder's first response):
```
19:47:46 — TTS call 1: "Merhaba,"                     → 16KB audio (~0.5s)
19:47:52 — TTS call 2: "tatiliniz için size yardımcı..." → 103KB audio (~3.2s)
19:47:56 — TTS call 3: "Konaklamayı planladığınız..."    → 146KB audio (~4.5s)
```

The other agent hears: `"Merhaba" [silence] "tatiliniz için..." [silence] "Konaklamayı..."` — fragmented audio with gaps and inconsistent voice per chunk.

**Impact on STT**:
- Caller's STT of above audio: `"anladım temmuz ayının 11'si ile 20's arasında konaklama planlıyorsunuz kaç kişi olacağınızı ve hangi olasını tercih ettiğinizi öğrenebilir miyim"`
- First sentence ("Merhaba, tatiliniz için...") was COMPLETELY LOST
- Second sentence was garbled with hallucinated dates
- Whisper/STT models expect continuous speech, not fragments with gaps

**Impact on user experience**:
- Transcript shows clean text: "Merhaba, tatiliniz için size yardımcı olmaktan memnuniyet duyarım."
- Audio sounds like fragmented speech with pauses and different voice characteristics per chunk
- User correctly reports: "words on screen are different from what I hear"

### 2. TTS Cold Start — 6 Second First Chunk (P1)

**Evidence from logs**:
```
19:47:46 — TTS POST for "Merhaba," (7 chars)
19:47:52 — First audio chunk received (6 seconds later!)
```

The fal.ai Freya TTS model needs to load/warm up on first call. A warmup task exists in the responder (`warmup_tts()` at line ~597) but is fire-and-forget — it doesn't block the conversation from starting.

**Impact**: First response takes 10s (STT 1s + correction 1s + LLM 0.5s + TTS cold start 6s + overhead). Subsequent responses take 2.5s (TTS warm, ~1s per call).

### 3. Gemini STT Correction Hallucination (P2)

When Freya STT produces severely garbled text, Gemini 2.0 Flash correction INVENTS plausible but wrong corrections:

| Raw STT | Gemini correction | Actual meaning |
|---------|-------------------|----------------|
| "oğlanmış işiyiz" | "Öğrenciyiz" (students) | Caller said "beş kişiyiz" (5 people) |
| "şirurada arıyorum" | "bir daire arıyorum" (apartment) | Caller said something about hotel |
| "hiko beklenmesin" | "beklemeniz gerekiyor" (you need to wait) | ✓ Good |

This causes agents to respond to wrong understanding, leading to conversation loops and repetition.

### 4. Conversation Looping / Repetition (P2)

From the test run conversation:
- Agent asks "How many people? What dates?" → Caller answers
- Agent asks "How many people and which room?" ← **Same question repeated** (didn't understand answer)
- Caller: "OK, waiting. Thanks."
- Agent: "Checking..."
- Caller: "OK, waiting. Thanks." ← **Repeating**
- Agent: "Found availability!" → Caller: "Yes, let's proceed"

The repetition happens because STT garbles the answer → agent doesn't register it → asks again.

### 5. Latency Breakdown per Turn

| Turn | STT | Gemini | LLM | TTS | Total* |
|------|-----|--------|-----|-----|--------|
| 2 | 1.2s | ~0.5s | 1.6s | 2.2s | 20.1s |
| 3 | 1.2s | ~0.5s | 0.7s | 1.0s | 13.0s |
| 4 | 1.0s | ~0.5s | 0.6s | 1.0s | 6.9s |
| 5 | 1.2s | ~0.5s | 1.0s | 2.9s | 17.7s |

*Total includes waiting for other agent to finish speaking + VAD detection time + cooldowns

### 6. STT Correction Adds Latency on Every Turn (P1 — Performance)

**Problem**: Gemini 2.0 Flash STT correction runs on EVERY turn, adding ~0.5s to the pipeline, even when Freya STT produces clean output.

**Evidence from logs**:
```
Turn 3 (short, clean input):
  Raw STT:    "Tabii bekliyorum. Teşekkürler"
  Gemini:     "Tabii, bekliyorum. Teşekkürler."
  Time spent: ~500ms for adding a comma and period

Turn 2 (garbled input):
  Raw STT:    "merhaba 15 yirmi temmuz ayiden arasında meraklama istiyoruz oğlanmış işiyiz"
  Gemini:     "Merhaba, 15-20 Temmuz tarihleri arasında konaklamak istiyoruz. Öğrenciyiz."
  Time spent: ~500ms — and hallucinated wrong correction anyway
```

**Impact**:
- 0.5s added to every turn regardless of STT quality
- For clean STT output (short sentences like "Tabii, bekliyorum"), correction is wasteful
- For severely garbled STT, correction HALLUCINATES — making things worse, not better
- Over a 10-turn conversation: 5s of wasted latency

**Key insight**: If batched TTS (Fix 1) improves audio quality, Freya STT should produce cleaner output. At that point, the correction step becomes mostly unnecessary overhead.

**Solution**: Make STT correction conditional (see Fix 7)

### 7. Fix 5 Pseudocode Won't Work (Technical Note)

**Issue with proposed Fix 5 (Event-Driven Cooldown)**:

1. `remote_track.is_silent(duration_ms=500)` is **not a real LiveKit Python SDK method**. Silence detection would need Silero VAD events or manual audio frame energy monitoring.

2. `await` inside `@room.on("data_received")` callback won't work — LiveKit event handlers are synchronous. Must use `asyncio.Event`:
```python
# CORRECT pattern:
turn_done_received = asyncio.Event()

@room.on("data_received")
def on_data_received(data: rtc.DataPacket):
    if "TURN_DONE" in message:
        turn_done_received.set()  # Signal, don't await

# In conversation loop (async context):
await turn_done_received.wait()
# Already have VAD for silence detection — reuse it
```

3. **Simpler alternative**: Delay `TURN_DONE` by 300ms after last audio frame (sender-side fix) instead of building receiver-side silence detection. The sender knows exactly when audio finishes locally.

### 8. Fixed Cooldown Creates Race Conditions (P0 — Architecture)

**Problem**: Both agents use `await asyncio.sleep(1.0)` after speaking before re-enabling VAD. This is a **fixed delay workaround** for audio propagation, not proper event-driven coordination.

**Race condition scenario**:
```
0ms   Agent A finishes TTS playback locally
0ms   Agent A publishes "TURN_DONE"
0ms   Agent A sleeps for 1000ms
50ms  Agent B receives "TURN_DONE" signal
200ms Agent A's audio still arriving at Agent B ← OVERLAP WINDOW
1000ms Agent A re-enables VAD
```

**Current mitigation**: 1s delay is long enough for most networks (but wastes time on fast networks)

**Proper solution**: Receiver should detect audio completion, not rely on sender's fixed delay (see Fix 5)

### 9. No Message Deduplication (P1 — Reliability)

**Problem**: Initial message and turn signals have no sequence numbers or deduplication logic.

**Failure scenarios**:
1. Handshake timeout + retry → `RESPONDER_READY` sent twice → caller might start conversation twice
2. Network hiccup → `TURN_DONE` delivered twice → receiver processes same turn twice
3. Agent crash during handshake → inconsistent state (one agent thinks handshake complete, other doesn't)

**Current mitigation**: None — relies on LiveKit data channel reliability (which is high, but not 100%)

**Proper solution**: Add message IDs and idempotency (see Fix 4)

### 10. Caller TTS Not Pre-Warmed (P2 — Inconsistency)

**Current**: Support agent has explicit TTS warmup. Caller relies on initial message pre-synthesis (which may complete before handshake, wasting the warmup effect).

**Impact**: Caller's first **response** (not initial message) might hit 6s cold start if initial message synthesis was too fast.

**Solution**: Add explicit warmup to caller agent (see Fix 6)

---

## What's Working Well

- **Overlaps fixed**: 0 overlaps detected (turn signaling via LiveKit data channel works)
- **Gemini STT correction works for mild garbles**: "spesik" → "spesifik", "olasını" → "oteli"
- **LLM response quality**: When given correct input, GPT-4o generates natural Turkish responses
- **Subsequent turn latency**: 2.5s acceptable (STT 1s + correction 0.5s + LLM 0.6s + TTS 1s)
- **Egress recording captures everything**: No missing first message

---

## Fix Plan

### Fix 1: Batch TTS Calls

**Problem**: Each sentence gets separate TTS call → audio gaps between sentences

**Solution**: First sentence TTS immediately (low latency), remaining sentences batched into single TTS call (continuous audio).

```
BEFORE: sentence1 → TTS → [GAP] → sentence2 → TTS → [GAP] → sentence3 → TTS
AFTER:  sentence1 → TTS → sentence2+sentence3 → TTS (single call, no gap)
```

**Implementation** in `stream_response_and_speak()` (both agents):

```python
async def tts_consumer():
    first_sentence = True
    while True:
        sentence = await queue.get()
        if sentence is None:
            break

        if first_sentence:
            # Send immediately for low time-to-first-audio
            first_sentence = False
            await speak(agent, audio_source, sentence)
        else:
            # Batch all available sentences from queue
            batch = sentence
            while not queue.empty():
                next_item = queue.get_nowait()
                if next_item is None:
                    if batch.strip():
                        await speak(agent, audio_source, batch)
                    return
                batch += " " + next_item
            await speak(agent, audio_source, batch)
```

**Expected result**: After first sentence, remaining text is spoken as one continuous audio stream. No gaps. STT on other end receives natural speech.

**Files**: `agents/caller_agent/main.py`, `agents/support_agent/main.py`

### Fix 2: Remove Comma Splitting

**Problem**: Sentences split at commas when buffer > 25 chars, creating tiny fragments like "Merhaba," (7 chars) or "Anladım," (8 chars).

**Solution**: Only split at sentence-ending punctuation (`.!?`), not at commas/semicolons.

```python
# BEFORE (line ~297-299 in both agents):
should_split = re.search(r'[.!?]\s', sentence_buf)
if not should_split and len(sentence_buf) > 25:
    should_split = re.search(r'[,;:]\s', sentence_buf)  # ← REMOVE THIS

# AFTER:
should_split = re.search(r'[.!?]\s', sentence_buf)
# No comma splitting — let sentences be complete
```

**Files**: `agents/caller_agent/main.py` (line ~297-299), `agents/support_agent/main.py` (line ~397-399)

### Fix 3: Ensure TTS Warmup Completes

**Problem**: Responder's TTS warmup is fire-and-forget → may not complete before first real TTS call → 6s cold start.

**Solution**: Await warmup completion before entering conversation loop.

**Responder** (`agents/support_agent/main.py`):
```python
# BEFORE:
warmup_task = asyncio.create_task(warmup_tts())  # fire-and-forget

# AFTER:
warmup_task = asyncio.create_task(warmup_tts())
# ... VAD setup code ...
await warmup_task  # Ensure TTS model is warm before conversation starts
```

**Caller** (`agents/caller_agent/main.py`): Already has pre-synthesis (which implicitly warms TTS). But add explicit warmup for the response TTS calls.

### Fix 4: Add Message Deduplication (P1 — Race Condition)

**Problem**: Initial message could be sent twice if handshake times out and retries. No protection against duplicate delivery.

**Solution**: Add message IDs to initial message and track processed messages.

```python
# In caller_agent/main.py, before sending initial message:
message_id = str(uuid.uuid4())
await room.local_participant.publish_data(
    f"INITIAL_MESSAGE:{message_id}".encode()
)

# In support_agent/main.py, track processed messages:
processed_messages = set()

@room.on("data_received")
def on_data_received(data: rtc.DataPacket):
    message = data.data.decode("utf-8")
    if message.startswith("INITIAL_MESSAGE:"):
        msg_id = message.split(":", 1)[1]
        if msg_id in processed_messages:
            return  # Skip duplicate
        processed_messages.add(msg_id)
```

**Expected result**: No duplicate initial messages even if network hiccups cause retries.

### Fix 5: Replace Fixed Cooldown with Event-Driven Coordination (P0 — Architecture)

**Current Problem**: 1.0s fixed `asyncio.sleep()` after speaking ([agents.md:404](agents.md#L404)) is a race condition workaround:

```python
# CURRENT (both agents):
await room.local_participant.publish_data(b"CALLER_TURN_DONE")
await asyncio.sleep(1.0)  # Wait for audio to propagate
listening_enabled.set()
```

**Why this is risky**:
- Audio transmission can take >1s on slow networks → other agent responds while you're still audible
- Audio transmission can take <500ms on fast networks → wastes 500ms per turn
- Creates artificial conversation delays (2s per exchange = 1s × 2 agents)

**Root cause**: Sender knows when TTS *finishes locally*, but doesn't know when audio *finishes playing remotely*.

**Better solution**: Receiver-side audio completion detection

```python
# SENDER (publish audio end timestamp):
last_audio_timestamp = time.time()
await room.local_participant.publish_data(
    f"TURN_DONE:{last_audio_timestamp}".encode()
)
await asyncio.sleep(0.3)  # Minimal safety margin
listening_enabled.set()

# RECEIVER (wait for actual audio completion):
@room.on("data_received")
def on_data_received(data: rtc.DataPacket):
    message = data.data.decode("utf-8")
    if message.startswith("TURN_DONE:"):
        timestamp = float(message.split(":", 1)[1])
        # Wait until audio track actually stops
        await wait_for_audio_silence(timeout=5.0)
        other_speaking.set()  # Now safe to respond

async def wait_for_audio_silence(timeout: float):
    """Wait until remote audio track shows no activity."""
    start = time.time()
    while time.time() - start < timeout:
        # Check audio track stats or VAD silence
        if remote_track.is_silent(duration_ms=500):
            return
        await asyncio.sleep(0.1)
```

**Expected result**:
- Faster response on good networks (no artificial 1s delay)
- Safer on slow networks (waits for actual silence)
- Saves ~2s per conversation exchange (1s × 2 agents)

**Alternative (simpler)**: Reduce to 0.5s as interim fix, implement full solution later.

### Fix 6: Add Explicit Caller TTS Warmup (P2 — Consistency)

**Current**: Only support agent has explicit warmup. Caller relies on initial message pre-synthesis to warm TTS.

**Problem**: If initial message synthesis completes too quickly, subsequent caller responses might hit cold TTS.

**Solution**: Add explicit warmup to caller agent (same pattern as support agent).

```python
# In caller_agent/main.py, after connection:
async def warmup_tts():
    try:
        async for _ in agent.tts.stream("Merhaba"):
            pass
        print("[CallerAgent] TTS warmed up")
    except Exception as e:
        print(f"[CallerAgent] TTS warmup failed: {e}")

warmup_task = asyncio.create_task(warmup_tts())
# ... continue with connection setup ...
await warmup_task  # Ensure warm before conversation
```

**Expected result**: Consistent TTS latency for both agents across all turns.

### Fix 7: Conditional STT Correction (P1 — Latency)

**Problem**: Gemini STT correction runs on every turn (~0.5s overhead), even when input is clean. For severely garbled input, it hallucainates wrong corrections anyway.

**Solution**: Only run correction when needed. Two heuristics:

```python
async def maybe_correct_stt(raw_text: str, context: str, config, http_client) -> str:
    """Only correct STT when it's likely to help."""

    # Skip correction for very short text (usually clean)
    if len(raw_text) < 15:
        return raw_text

    # Skip if text already looks clean (proper punctuation, capitalization)
    has_punctuation = any(c in raw_text for c in '.!?,;:')
    starts_with_capital = raw_text[0].isupper()
    if has_punctuation and starts_with_capital:
        return raw_text

    # Run correction for messy STT output
    return await correct_stt_with_llm(raw_text, context, config, http_client)
```

**When to implement**: After Fix 1 (batched TTS) is deployed and we can measure the new STT quality. If Freya STT produces cleaner output with continuous audio, this saves 0.5s per turn on most turns.

**Files**: `agents/caller_agent/main.py` (STT correction call site), `agents/support_agent/main.py` (STT correction call site)

---

## Expected Improvements

| Metric | Before | Expected After |
|--------|--------|----------------|
| First response latency | 10s | 4-5s |
| Inter-sentence audio gaps | 0.5-2s per sentence | 0s (batched) |
| STT accuracy | Terrible (fragmented audio input) | Better (continuous audio) |
| Transcript ≈ audio | Mismatch (fragments vs clean text) | Closer match |
| Conversation repetition | Frequent | Reduced |
| Number of TTS calls per turn | 2-4 | 2 (first sentence + remainder batch) |
| **Artificial conversation delay** | **2s per exchange (1s × 2)** | **0s (event-driven) or 1s (0.5s × 2)** |
| **Duplicate message handling** | **Unprotected** | **Deduplication via message IDs** |
| **Race conditions** | **Fixed sleep masks timing issues** | **Event-driven coordination** |
| **Caller TTS consistency** | **May hit cold start** | **Pre-warmed like support agent** |
| **STT correction overhead** | **0.5s every turn** | **0s most turns (conditional)** |

---

## Not Changed

- **STT provider**: Keeping Freya (fal.ai whisper-trt) — hypothesis is that fixing audio fragmentation will improve STT quality
- **STT correction**: Keeping Gemini 2.0 Flash (works well when input is reasonable)
- **LLM provider**: Keeping OpenAI GPT-4o direct
- **TTS provider**: Keeping Freya TTS streaming
- **Turn signaling**: Data channel approach is correct, just needs deduplication
- **Transcript reporting**: Each agent reports its own LLM text, working correctly

---

## Summary: Audio Quality vs Architecture

This analysis identified **two categories** of issues:

### Category 1: Audio Quality (P0 — User-Facing)
**Symptoms**: Fragmented speech, transcript doesn't match audio, STT garbling, repetition
**Root cause**: Sentence-level TTS creates gaps between chunks
**Fixes**: 1-3, 7 (batched TTS, no comma split, warmup, conditional STT correction)
**Impact**: Directly visible to users, affects conversation success rate

### Category 2: Architecture (P0-P2 — Reliability)
**Symptoms**: Rare edge cases (duplicate messages, timing-dependent overlaps, inconsistent warmup)
**Root cause**: Fixed delays instead of event-driven coordination, no idempotency
**Fixes**: 4-6 (message IDs, event-driven cooldown, caller warmup)
**Impact**: System reliability under network variability, scalability

**Recommendation**: Implement **both categories** but in two phases:
1. **Phase 1**: Fixes 1-3 (audio quality) — unblocks user testing
2. **Phase 2**: Fixes 4-6 (architecture) — production hardening

**Why not combine?** Batched TTS (Fix 1) significantly changes audio timing, which could mask or expose issues with fixed cooldowns (Fix 5). Better to fix audio first, measure timing, then optimize coordination.

---

## Verification Checklist

### Audio Quality (Fixes 1-3)
- [ ] Deploy both agents to Fly.io
- [ ] Run a voice test conversation
- [ ] Check TTS logs: first sentence alone, remaining batched (not 3-4 separate TTS calls)
- [ ] Check no comma-split fragments in TTS input (no "Merhaba," alone)
- [ ] Measure first response latency (target: < 5s)
- [ ] Listen to egress recording: speech should be continuous without gaps
- [ ] Compare transcript with audio: words should match more closely
- [ ] Check STT correction logs: Gemini input should be more coherent
- [ ] Conversation should progress without excessive repetition
- [ ] No overlaps (should remain fixed)

### Architectural Improvements (Fixes 4-6)
- [ ] **Message deduplication**: Check logs for duplicate initial messages (should be 0)
- [ ] **Message deduplication**: Verify `INITIAL_MESSAGE:{uuid}` format in data channel logs
- [ ] **Cooldown timing**: Measure conversation exchange delay (should be <1s total, ideally <0.5s with event-driven)
- [ ] **Cooldown timing**: Check for overlaps on slow networks (WiFi with 200ms+ latency)
- [ ] **Cooldown timing**: Verify no artificial pauses on fast networks
- [ ] **Caller TTS warmup**: Check caller's first response latency (should be <3s, not 6s+)
- [ ] **Caller TTS warmup**: Verify warmup log message appears before conversation starts
- [ ] **Race conditions**: Run 10 tests, check for any timing-related failures or duplicates

---

## Files to Modify

| File | Changes | Priority |
|------|---------|----------|
| `agents/caller_agent/main.py` | **Fix 1**: Batch TTS in `stream_response_and_speak()` (~line 250-350) | P0 |
| | **Fix 2**: Remove comma split (~line 297-299) | P0 |
| | **Fix 4**: Add message ID to initial message send | P1 |
| | **Fix 5**: Replace `asyncio.sleep(1.0)` with event-driven or reduce to 0.5s (~line 450) | P0 |
| | **Fix 6**: Add explicit TTS warmup task (~line 550) | P2 |
| | **Fix 7**: Conditional STT correction in conversation loop (~line 640) | P1 |
| `agents/support_agent/main.py` | **Fix 1**: Batch TTS in `stream_response_and_speak()` + `_speak_sentences()` (~line 350-450) | P0 |
| | **Fix 2**: Remove comma split (~line 397-399) | P0 |
| | **Fix 3**: Await warmup task completion (~line 597) | P1 |
| | **Fix 4**: Track processed message IDs in `on_data_received` (~line 485) | P1 |
| | **Fix 5**: Replace `asyncio.sleep(1.0)` with event-driven or reduce to 0.5s (~line 550) | P0 |
| | **Fix 7**: Conditional STT correction in `correct_stt()` (~line 224) | P1 |

**Implementation order**:
1. **Phase 1 (Audio Quality)**: Fixes 1-3 — Solve immediate audio fragmentation issue
2. **Phase 1.5 (Latency)**: Fix 7 — Conditional STT correction (after measuring Fix 1 impact)
3. **Phase 2 (Architecture)**: Fixes 4-6 — Improve reliability and remove race conditions

---

## Architectural Q&A: Race Conditions & Design Patterns

Based on deep-dive analysis of the turn-taking system:

### Q: Why does the fixed 1s cooldown work most of the time?
**A**: 1s is empirically sufficient for typical network latency (50-200ms) + audio propagation (100-300ms) + processing buffer (200ms). But it's **defensive programming** that masks the real issue: sender doesn't know when receiver actually hears silence.

### Q: Is the data channel approach for turn signaling correct?
**A**: **Yes** — LiveKit data channels are the standard for WebRTC control signaling. The issue isn't the transport, it's the **lack of idempotency** and **ack mechanism**. Solution: Add message IDs (Fix 4), not change transport.

### Q: Why aren't turn signals and audio playback parallel?
**A**: They **should be sequential** for correctness:
```python
# CORRECT (current):
await publish_data(b"CALLER_SPEAKING")  # 1. Signal intent
await play_audio(...)                   # 2. Play audio
await publish_data(b"CALLER_TURN_DONE") # 3. Signal completion

# WRONG (parallel):
await asyncio.gather(
    publish_data(b"CALLER_SPEAKING"),
    play_audio(...)  # If this finishes first, TURN_DONE might arrive before audio!
)
```

Ordering guarantee is critical: other agent must receive `SPEAKING` before audio starts, and `TURN_DONE` after audio completes.

### Q: Could we initialize VAD earlier (at agent creation, not connection)?
**A**: **No** — VAD needs the LiveKit audio stream as input, which doesn't exist until `room.connect()` completes. You can pre-load the VAD **model** (which is already cached by livekit-agents), but not create the **stream** until audio feed is available.

### Q: What's the most important fix?
**A**: **Fix 1 (batched TTS)** — it's the root cause of transcript≠audio mismatch, which breaks user trust. Architectural fixes (4-6) are important for production reliability, but won't impact user perception as much.

### Q: Should we implement event-driven cooldown (Fix 5) in Phase 1?
**A**: **No** — batched TTS will change audio timing characteristics. Measure the new timing first, then optimize cooldown. Interim: reduce to 0.5s (safe enough with batching). Full event-driven solution in Phase 2.
