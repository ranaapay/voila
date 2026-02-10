# Real-Time Voice Testing with LiveKit + fal.ai

This document describes Voila's real-time voice testing system, which enables testing voice AI agents through simulated phone conversations using LiveKit and fal.ai.

## Overview

Voila now supports **real-time voice testing** in addition to text simulations and audio uploads. This feature allows you to test voice agents with realistic, bidirectional audio conversations where a simulated caller (powered by fal.ai) interacts with your agent in real-time.

### What It Does

- Creates LiveKit WebRTC rooms for real-time audio conversations
- Spawns an intelligent caller agent that listens, reasons, and responds using voice
- Monitors conversations in real-time with live transcripts
- Evaluates voice quality metrics (latency, naturalness, turn-taking)
- Reuses existing scenarios, personas, and evaluation infrastructure

### When to Use It

- **Final validation** before production deployment
- **Voice quality testing** (response latency, speech naturalness, interruption handling)
- **Realistic conversation flows** that require actual voice interaction
- **Integration testing** with your agent's voice system

**Cost consideration**: Real-time voice tests cost ~$0.30-0.50 per conversation vs ~$0.01 for text simulations. Use text simulations for bulk testing and voice tests for final validation.

## Architecture

### High-Level Flow

```
User → Triggers Voice Test → Voila Creates LiveKit Room
                                      ↓
                            Agent Under Test Joins Room (WebRTC/SIP)
                                      ↓
                            Voila Spawns Python Caller Agent
                                      ↓
                      Caller & Agent Converse (Bidirectional Audio)
                                      ↓
                         Conversation Ends → Room Closed
                                      ↓
                     Voila Evaluates (Transcript + Voice Metrics)
```

### Components

1. **LiveKit Server** (Cloud or self-hosted)
   - Manages WebRTC rooms
   - Routes audio between participants
   - Records conversations

2. **Python Caller Agent** (LiveKit Agents framework)
   - **STT**: Deepgram Nova 2 (transcribes agent's speech)
   - **LLM**: Groq Llama 3.1 8B (generates caller responses based on persona)
   - **TTS**: fal.ai F5 TTS (converts text to speech)
   - **VAD**: Silero (detects speech/silence)

3. **Voila Backend** (Node.js)
   - Creates and manages LiveKit rooms
   - Spawns caller agent processes
   - Monitors conversation progress
   - Evaluates completed conversations

4. **Agent Under Test**
   - Your voice agent (external system)
   - Connects to LiveKit room via WebRTC or SIP
   - Uses its own voice system

## How It Works

### Conversation Flow

1. **User triggers test** → Selects agent, scenarios, and "Voice Mode"
2. **Room creation** → Voila creates LiveKit room and generates connection URL
3. **Agent joins** → Agent under test connects to room (WebRTC/SIP)
4. **Caller spawns** → Voila starts Python caller agent, which joins the room
5. **Initial message** → Caller speaks first using scenario's initial message
6. **Agent responds** → Agent speaks (using its own voice system)
7. **Caller listens** → Deepgram STT transcribes agent's speech
8. **Caller reasons** → Groq LLM generates next response based on persona and conversation context
9. **Caller speaks** → fal.ai TTS converts response to speech
10. **Loop continues** → Steps 6-9 repeat until goal reached, max turns hit, or `[CONVERSATION_END]` detected
11. **Conversation ends** → Room closes, recording saved
12. **Evaluation** → Voila transcribes, extracts audio features, runs LLM-as-judge

### Turn Detection

The caller agent automatically detects:
- **End markers**: `[CONVERSATION_END]` in LLM responses
- **Max turns**: Configured per scenario (default: 10 for voice, 20 for text)
- **Silence timeout**: 30 seconds of no speech
- **Manual stop**: Via UI or API

## Database Schema

### New Table: `livekitSessions`

Tracks active and completed LiveKit voice sessions.

**Key fields:**
- `roomName`, `roomSid` - LiveKit room identifiers
- `status` - `"pending" | "connecting" | "active" | "ended" | "failed"`
- `agentConnectionUrl`, `agentToken` - For agent to join room
- `callerAgentProcessId` - Python process or container ID
- `liveTranscript` - Real-time transcript (updated during conversation)
- `conversationId` - Links to final evaluated conversation

### Schema Extensions

**conversations table:**
- New source type: `"livekit"`
- New field: `livekitSessionId` (reference to session)

**testRuns table:**
- New field: `mode` - `"simulation" | "voice"`

## API Endpoints

### Create Session
```
POST /api/realtime/sessions/create

Body:
{
  "testRunId": "uuid",
  "scenarioId": "uuid",
  "agentId": "uuid"
}

Response:
{
  "sessionId": "uuid",
  "roomName": "voila-test-...",
  "agentConnectionUrl": "wss://...",
  "agentToken": "eyJhbG...",
  "status": "pending"
}
```

### Start Session
```
POST /api/realtime/sessions/{sessionId}/start

Response:
{
  "status": "active",
  "callerAgentNodeId": "container-abc123",
  "startedAt": "2026-02-08T12:00:00Z"
}
```

### Get Status (Polling)
```
GET /api/realtime/sessions/{sessionId}/status

Response:
{
  "status": "active",
  "turnCount": 5,
  "durationMs": 45000,
  "liveTranscript": [
    { "role": "caller", "content": "Hi there!", "timestamp": "..." },
    { "role": "agent", "content": "Hello! How can I help?", "timestamp": "..." }
  ],
  "conversationId": "uuid",
  "errorMessage": null
}
```

### Stop Session
```
POST /api/realtime/sessions/{sessionId}/stop

Response:
{
  "status": "ended",
  "conversationId": "uuid",
  "endedAt": "2026-02-08T12:02:30Z"
}
```

### WebSocket Events (Real-time Updates)
```
GET /api/realtime/sessions/{sessionId}/events
→ Upgrade to WebSocket

Event Types:
- session_started
- turn_detected
- turn_completed
- session_ended
- error
```

## Setup

### Prerequisites

1. **LiveKit Account**
   - Sign up at [livekit.io](https://livekit.io)
   - Get API key and secret
   - Note your LiveKit URL

2. **fal.ai API Key**
   - Sign up at [fal.ai](https://fal.ai)
   - Get API key from dashboard

3. **Existing Voila Setup**
   - GROQ_API_KEY (for caller LLM)
   - DEEPGRAM_API_KEY (for transcription)

### Environment Variables

Add to `.env.local`:

```bash
# LiveKit Configuration
LIVEKIT_URL=wss://your-project.livekit.cloud
LIVEKIT_API_KEY=your_api_key
LIVEKIT_API_SECRET=your_api_secret

# fal.ai API Key
FAL_AI_API_KEY=your_fal_ai_key

# Caller Agent Configuration
CALLER_AGENT_MODE=docker  # "docker" | "local" | "lambda"
CALLER_AGENT_IMAGE=voila-caller-agent:latest

# Already exists (reused)
GROQ_API_KEY=your_groq_key
DEEPGRAM_API_KEY=your_deepgram_key
```

### Installation

1. **Install Node.js dependencies**
```bash
npm install livekit-server-sdk livekit-client ws
```

2. **Build Python caller agent**
```bash
cd agents/caller_agent
pip install -r requirements.txt
# Or build Docker image
docker build -t voila-caller-agent .
```

3. **Run database migrations**
```bash
npm run db:generate
npm run db:migrate
```

## Usage

### Creating a Voice Test

1. **Create or select an agent**
   - Navigate to Agents page
   - Ensure agent has proper system prompt

2. **Create scenarios**
   - Define caller persona, goal, success criteria
   - Set max turns (recommended: 10 for voice tests)

3. **Create test run with Voice Mode**
   - Navigate to Test Runs → New Test Run
   - Select "Voice Mode" (vs "Simulation Mode")
   - Choose agent and scenarios
   - Click "Create & Start Run"

4. **Agent connection**
   - Voila generates connection URL and token
   - Your agent must connect to LiveKit room using these credentials
   - Support for WebRTC clients and SIP endpoints

5. **Monitor progress**
   - View real-time transcript as conversation happens
   - See turn count and duration
   - Check status (pending → connecting → active → ended)

6. **Review results**
   - After conversation ends, evaluation runs automatically
   - View content metrics (task completion, naturalness, etc.)
   - View voice metrics (latency, speech quality, turn-taking)
   - Listen to recording
   - Read judge's reasoning

### Agent Connection Methods

Your agent can connect to the LiveKit room using:

**Option 1: WebRTC Client SDK**
```javascript
import { Room } from 'livekit-client';

const room = new Room();
await room.connect(agentConnectionUrl, agentToken);
```

**Option 2: SIP/PSTN**
- Use LiveKit's SIP integration
- Connect via phone number
- Ideal for testing phone-based agents

**Option 3: Custom WebRTC**
- Implement WebRTC protocol directly
- Use connection URL and JWT token

## Cost Breakdown

Real-time voice tests incur costs from multiple services:

| Service | Usage | Cost | Example (2min test) |
|---------|-------|------|-------------------|
| **LiveKit** | Per participant-minute | $0.08/min | 2 participants × 2min × $0.08 = $0.32 |
| **Deepgram Streaming** | Per audio minute | $0.0043/min | 2min × $0.0043 = $0.01 |
| **fal.ai TTS** | Per 1,000 characters | $0.05/1k chars | 500 chars × $0.05/1k = $0.03 |
| **Groq LLM** | Per token (caller) | ~$0.0001/turn | 5 turns × $0.0001 = $0.0005 |
| **Evaluation** | Per metric | $0.002/metric | 8 metrics × $0.002 = $0.016 |
| **Total** | | | **~$0.38** |

**Comparison**:
- Text simulation: ~$0.01 per conversation
- Real-time voice: ~$0.30-0.50 per conversation

**Optimization tips**:
- Use shorter max turns (10 vs 20)
- Test critical scenarios with voice, rest with text
- Batch tests during off-peak hours

## Python Caller Agent

The caller agent is a Python process built with LiveKit Agents framework.

### Pipeline Components

```python
# STT: Deepgram Nova 2
stt = deepgram.STT(model="nova-2", language="en")

# LLM: Groq Llama 3.1 8B
llm = openai.LLM(
    base_url="https://api.groq.com/openai/v1",
    model="llama-3.1-8b-instant"
)

# TTS: fal.ai F5 TTS
tts = FalAITTS(model="fal-ai/f5-tts")

# Voice Assistant
assistant = VoiceAssistant(
    vad=agents.silero.VAD.load(),
    stt=stt,
    llm=llm,
    tts=tts
)
```

### Deployment Options

**Local (Development)**
```bash
python agents/caller_agent/main.py --session-id {sessionId}
```

**Docker (Production)**
```bash
docker run voila-caller-agent --session-id {sessionId}
```

**AWS Lambda (Serverless)**
- Package agent as Lambda function
- Invoke on session creation
- Auto-scales with load

### Persona Loading

The caller agent fetches scenario and persona from Voila:

```python
GET /api/realtime/agent/scenario?sessionId={id}

Response:
{
  "persona": "A busy professional...",
  "goal": "Book a table for 4...",
  "successCriteria": "Agent confirms...",
  "initialMessage": "Hi, I need to make a reservation.",
  "maxTurns": 10
}
```

The agent uses this to build the LLM system prompt, similar to text simulations.

## Evaluation

### Voice Metrics

Real-time voice tests are evaluated using both **content** and **voice** metrics:

**Content Metrics** (same as text simulations):
- Task Completion
- Instruction Following
- Conversation Naturalness
- Hallucination Detection

**Voice Metrics** (extracted from audio):
- Response Latency (time between turns)
- Speech Naturalness (prosody, pacing)
- Turn-Taking Quality (interruptions, overlaps)
- Voice Consistency (stable tone)

### Audio Feature Extraction

After conversation ends, Voila:
1. Downloads LiveKit recording
2. Transcribes via Deepgram (or reuses live transcript)
3. Extracts audio features (latency, speech rate, overlaps, confidence)
4. Passes features to voice judge prompts
5. Runs LLM-as-judge on all metrics
6. Saves scores and reasoning

### Pass/Fail Criteria

Same as text simulations:
- No metric scored 0 (no evaluation failures)
- Normalized overall score ≥ 6

## Testing

### Development Testing

Use the test endpoint to validate the pipeline:

```bash
POST /api/test/seed-realtime

Creates:
- 1 agent
- 1 scenario
- 1 LiveKit session
- Starts caller agent locally
- Simulates 5-turn conversation
- Verifies transcript and evaluation
```

### Manual Testing

1. Create session via API
2. Connect test agent using WebRTC client
3. Monitor real-time transcript
4. Verify conversation flow
5. Check evaluation results

### Load Testing

Target capacity:
- **Concurrent sessions**: 10-20 simultaneous conversations
- **Room cleanup**: < 5 seconds
- **Transcript writes**: Real-time (< 200ms per turn)

## Troubleshooting

### Agent Won't Connect

**Symptoms**: Session stays in "connecting" status

**Solutions**:
- Verify LiveKit URL is correct (wss:// protocol)
- Check agent token is valid (not expired)
- Ensure agent has network access to LiveKit server
- Check firewall rules for WebRTC ports

### Caller Agent Crashes

**Symptoms**: Session status = "failed", error message in database

**Solutions**:
- Check Python agent logs
- Verify all API keys are set (GROQ_API_KEY, DEEPGRAM_API_KEY, FAL_AI_API_KEY)
- Ensure LiveKit Agents SDK is installed
- Check network connectivity

### No Audio Heard

**Symptoms**: Participants connected but no audio

**Solutions**:
- Check microphone/speaker permissions
- Verify audio tracks are publishing
- Test with LiveKit example apps
- Check NAT/firewall settings

### High Costs

**Symptoms**: Unexpectedly high bills

**Solutions**:
- Reduce max turns (10 instead of 20)
- Close idle rooms promptly
- Use text simulations for bulk tests
- Set cost limits in test runs
- Monitor LiveKit usage dashboard

### Transcription Errors

**Symptoms**: Inaccurate transcript, wrong speaker attribution

**Solutions**:
- Check audio quality (background noise, volume)
- Verify speaker mapping is correct
- Use Deepgram's enhanced models
- Test with higher-quality audio

## Roadmap

### Short-Term (Next Release)
- Multi-language support (Spanish, French, etc.)
- Custom fal.ai voice selection
- SIP bridge for phone agents
- Real-time streaming transcripts (WebSocket)

### Medium-Term
- Interruption testing (simulate caller interruptions)
- Background noise injection (test robustness)
- Video support (for visual agents)
- Multi-party conversations (group calls)

### Long-Term
- Voice analytics (emotion detection, sentiment)
- Accent variation testing
- Production traffic replay
- Voice cloning for specific personas

## Architecture Details

### File Structure

```
src/
├── lib/
│   ├── livekit/
│   │   ├── client.ts           # LiveKit SDK client
│   │   ├── room-manager.ts     # Room creation, token generation
│   │   ├── webhooks.ts         # LiveKit webhook handlers
│   │   ├── recording.ts        # Recording management
│   │   └── types.ts            # TypeScript types
│   └── realtime-voice/
│       ├── orchestrator.ts     # Session lifecycle
│       ├── session-manager.ts  # Active session tracking
│       ├── caller-agent-spawner.ts  # Python agent spawning
│       ├── processor.ts        # Post-conversation processing
│       ├── audio-features.ts   # Audio feature extraction
│       ├── cost-tracker.ts     # Cost calculation
│       └── event-emitter.ts    # Real-time events
├── app/api/realtime/
│   ├── sessions/
│   │   ├── create/route.ts
│   │   └── [sessionId]/
│   │       ├── start/route.ts
│   │       ├── stop/route.ts
│   │       ├── status/route.ts
│   │       └── events/route.ts
│   └── agent/
│       ├── scenario/route.ts   # Caller agent fetches scenario
│       └── transcript/route.ts # Caller agent posts turns
└── db/schema/
    └── livekit-sessions.ts     # Session tracking table

agents/
└── caller_agent/
    ├── main.py                 # Agent entrypoint
    ├── pipeline.py             # STT-LLM-TTS setup
    ├── persona_handler.py      # Persona loading
    ├── conversation_manager.py # Turn tracking
    ├── tts_falai.py           # fal.ai TTS plugin
    ├── config.py              # Configuration
    ├── requirements.txt
    └── Dockerfile
```

### State Machine

LiveKit session states:

```
pending → connecting → active → ended
    ↓          ↓         ↓        ↓
  failed     failed   failed   (final)
```

**pending**: Session created, room ready, waiting for participants
**connecting**: Caller agent spawned, waiting for both participants to join
**active**: Both participants joined, conversation in progress
**ended**: Conversation completed, processing started
**failed**: Error occurred at any stage

## References

- [LiveKit Documentation](https://docs.livekit.io)
- [LiveKit Agents Framework](https://docs.livekit.io/agents/)
- [fal.ai TTS Models](https://fal.ai/models)
- [Deepgram Streaming API](https://developers.deepgram.com/reference/speech-to-text/listen-streaming)
- [Groq API Documentation](https://console.groq.com/docs)

## Support

For issues or questions:
- GitHub Issues: [voila/issues](https://github.com/your-org/voila/issues)
- Slack: #voila-support
- Email: support@voila.example.com

## License

Same as Voila main project.
