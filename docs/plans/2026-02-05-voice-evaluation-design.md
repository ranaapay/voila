# Voice AI Evaluation Design

Extend Voila from text-only simulation to real voice AI evaluation. Users upload audio recordings of voice agent conversations. Voila analyzes both the content (what was said) and the voice quality (how it sounded).

## Input

Audio file upload (`.wav`, `.mp3`, `.m4a`, `.ogg`). A recording of a conversation between a caller and a voice AI agent.

## Processing Pipeline

### 1. Upload & Storage

- `POST /api/audio/upload` accepts multipart file upload
- Store files in `uploads/conversations/{id}/` (local filesystem, S3-ready later)
- Create `audio_uploads` record with metadata (size, duration, mime type)

### 2. Speaker Diarization + Transcription (Deepgram)

- Single API call to Deepgram with `diarize=true` and `punctuate=true`
- Returns timestamped transcript with speaker labels
- User maps speakers to roles (caller vs agent) or auto-detect (first speaker = caller)
- Result: structured transcript identical in shape to existing `TranscriptTurn[]`, plus timing data

### 3. Audio Feature Extraction

Computed from diarization timestamps (no extra API):

| Feature | Computation |
|---------|-------------|
| Per-turn response latency | Gap (seconds) between end of one speaker and start of next |
| Overlap duration | Total time both speakers talk simultaneously |
| Speech rate per turn | Words in turn / turn duration (WPM) |
| Silence ratio | Total silence / total conversation duration |
| Turn count | Number of speaker turns |
| Average turn duration | Mean duration per turn, per speaker |

Stored as JSON in `conversations.audioFeatures`.

### 4. Content Evaluation (existing)

Existing LLM-as-judge evaluates the transcript on:
- Task Completion
- Instruction Following
- Conversation Naturalness
- Hallucination Detection

No changes to existing evaluation engine.

### 5. Voice Quality Evaluation (new)

New LLM-as-judge prompt that receives transcript + audio features, evaluates:

| Metric | What it measures | Scoring |
|--------|-----------------|---------|
| Response Latency | Time between caller finishing and agent starting | Computed: < 1s = 10, 1-2s = 7, 2-3s = 4, > 3s = 1 |
| Speech Naturalness | Human-like prosody, pacing, absence of robotic artifacts | LLM judges transcript + speech rate patterns + pause data |
| Turn-Taking Quality | Clean turn transitions, no interruptions or awkward silences | Computed from overlap data + silence gaps |
| Voice Consistency | Stable tone, appropriate emotional range throughout | LLM judges speech rate variance + transcript sentiment |

All scored 0-10, same as content metrics.

## Data Model Changes

### New table: `audio_uploads`

```
id              text    PK, UUID
conversationId  text    FK -> conversations (nullable)
filePath        text    not null
fileName        text    not null
fileSize        integer not null (bytes)
durationMs      integer (nullable, set after processing)
mimeType        text    not null
status          text    "pending" | "processing" | "completed" | "failed"
deepgramResult  text    JSON (nullable, raw Deepgram response)
createdAt       integer timestamp
```

### Extend `conversations`

```
+ audioUploadId  text  FK -> audio_uploads (nullable)
+ audioFeatures  text  JSON (nullable) — computed latency, speech rates, etc.
```

### Extend `metrics`

```
+ category  text  "content" | "voice" (default: "content")
```

### New seed metrics

- Response Latency (voice, computed — not LLM-judged)
- Speech Naturalness (voice, LLM-judged)
- Turn-Taking Quality (voice, computed)
- Voice Consistency (voice, LLM-judged)

## UI Changes

### New route: `/conversations/upload`

1. Drag-and-drop or file picker for audio upload
2. Processing status indicator (uploading → transcribing → extracting → evaluating)
3. Speaker mapping step (assign speaker_0/speaker_1 to caller/agent roles)
4. Redirect to conversation detail page when complete

### Updated conversation detail page

- Audio player for the uploaded recording
- Transcript view with timestamps and speaker labels
- Scorecard with two sections:
  - **Content Scores** — existing metrics
  - **Voice Scores** — new voice metrics
- Audio features summary (avg latency, speech rate, silence ratio)

### Updated run detail page

- Shows voice metrics alongside content metrics in the evaluation summary
- Overall score incorporates both content and voice scores

## API Routes

| Route | Method | Purpose |
|-------|--------|---------|
| `/api/audio/upload` | POST | Upload audio file, create audio_uploads record |
| `/api/audio/[id]/process` | POST | Trigger Deepgram transcription + feature extraction |
| `/api/audio/[id]/status` | GET | Poll processing status |
| `/api/audio/[id]/speakers` | POST | Map speakers to roles (caller/agent) |
| `/api/audio/[id]/evaluate` | POST | Run content + voice evaluation on processed audio |

## Dependencies

- `@deepgram/sdk` — Deepgram Node.js SDK for transcription + diarization
- `formidable` or Next.js built-in — multipart file upload handling

## Environment

```
DEEPGRAM_API_KEY=your_deepgram_api_key_here
```

## Future: Live Audio Stream

After file upload works, the next phase adds:
- WebSocket endpoint that connects to a voice agent's streaming API
- Real-time audio capture and processing
- Live evaluation as the conversation happens
