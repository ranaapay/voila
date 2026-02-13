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

### Fix 4: Reduce Post-Speech Cooldown

**Current**: 1.0s cooldown after speaking (both agents)

**New**: 0.5s — less needed with batched TTS (fewer gap-related issues).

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

---

## Not Changed

- **STT provider**: Keeping Freya (fal.ai whisper-trt) — hypothesis is that fixing audio fragmentation will improve STT quality
- **STT correction**: Keeping Gemini 2.0 Flash (works well when input is reasonable)
- **LLM provider**: Keeping OpenAI GPT-4o direct
- **TTS provider**: Keeping Freya TTS streaming
- **Turn signaling**: Working correctly, no changes needed
- **Transcript reporting**: Each agent reports its own LLM text, working correctly

---

## Verification Checklist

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

---

## Files to Modify

| File | Changes |
|------|---------|
| `agents/caller_agent/main.py` | Batch TTS in `stream_response_and_speak()`, remove comma split (~line 297-299), reduce cooldown to 0.5s |
| `agents/support_agent/main.py` | Batch TTS in `stream_response_and_speak()` + `_speak_sentences()`, remove comma split (~line 397-399), await warmup, reduce cooldown to 0.5s |
