# Voice Testing UI Guide

This guide explains how to test the real-time voice testing feature through the Voila UI.

## Prerequisites

### 1. Environment Configuration

Add the following to your `.env.local`:

```bash
# LiveKit Configuration (Required for Voice Mode)
LIVEKIT_URL=wss://your-project.livekit.cloud
LIVEKIT_API_KEY=your_api_key
LIVEKIT_API_SECRET=your_api_secret

# fal.ai API Key (for TTS)
FAL_AI_API_KEY=your_fal_ai_key

# Caller Agent Mode
CALLER_AGENT_MODE=docker  # "docker" | "local" | "lambda"
CALLER_AGENT_IMAGE=voila-caller-agent:latest

# Already required
GROQ_API_KEY=your_groq_key
DEEPGRAM_API_KEY=your_deepgram_key
```

### 2. Python Caller Agent

Build the Python caller agent:

```bash
cd agents/caller_agent
pip install -r requirements.txt

# Or build Docker image
docker build -t voila-caller-agent .
```

### 3. Database Migration

Ensure your database has the latest schema:

```bash
npm run db:generate
npm run db:migrate
npm run db:seed  # Seeds default metrics including voice metrics
```

---

## Testing Voice Mode Through UI

### Step 1: Verify LiveKit Configuration

1. Navigate to **http://localhost:3000/runs/new**
2. Look at the "Test Mode" selector
3. **If Voice card is disabled** (grayed out with "Not configured"):
   - LiveKit environment variables are missing
   - Check your `.env.local` has all three: `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`
   - Restart the dev server: `npm run dev`
4. **If Voice card is enabled**:
   - LiveKit is properly configured
   - You can proceed with voice testing

### Step 2: Create Test Data

If you don't have agents and scenarios:

```bash
# Seed sample data via the Test FAB (if enabled)
# Or use the API:
curl -X POST http://localhost:3000/api/test/seed

# Or seed specifically for realtime testing:
curl -X POST http://localhost:3000/api/test/seed-realtime
```

Alternatively, create manually:
1. **Create an Agent** at `/agents/new`
2. **Create a Scenario** at `/scenarios/new` with:
   - Caller persona
   - Goal
   - Success criteria
   - Initial message
   - Max turns (recommend 10 for voice tests)

### Step 3: Create a Voice Test Run

1. Go to **http://localhost:3000/runs/new**
2. Enter a **Run Name** (e.g., "Voice Test - Customer Support")
3. Select **Test Mode**:
   - Click the **Voice** card (with microphone icon)
   - You'll see a cost warning: "Voice tests use real-time audio processing and cost significantly more than text simulations"
4. Select an **Agent** from the dropdown
5. Check one or more **Scenarios**
6. Click **Create & Start Run**

### Step 4: View Voice Run Details

After creation, you'll be redirected to the run detail page:

1. **Mode Badge**: Look for the badge showing "Voice" with a microphone icon (next to the status badge)
2. **Status Badge**: Shows "pending" initially
3. **Scenario Tabs**: Each selected scenario has its own tab

### Step 5: Start a Voice Session

For each scenario tab:

1. You'll see a **"Start Voice Test"** button with a microphone icon
2. Click **Start Voice Test**
3. The UI will:
   - Create a LiveKit session
   - Show the **Agent Connection Panel** with:
     - Room name
     - WebRTC Connection URL (with copy button)
     - JWT Token (with copy button, truncated for security)
     - Status badge showing "Waiting for agent"
   - Show the **Session Monitor** panel

### Step 6: Connect Your Agent

Your voice agent needs to connect to the LiveKit room:

**Using the credentials displayed:**
1. Copy the **WebRTC Connection URL**
2. Copy the **JWT Token**
3. Connect your agent using one of these methods:

**WebRTC Client SDK (JavaScript):**
```javascript
import { Room } from 'livekit-client';

const room = new Room();
await room.connect(connectionUrl, token);
```

**LiveKit CLI (for testing):**
```bash
livekit-cli join-room \
  --url wss://your-project.livekit.cloud \
  --token <paste-token-here>
```

**SIP/Phone:** Configure LiveKit SIP bridge to route calls to the room.

### Step 7: Monitor the Session

Once both participants (your agent + caller agent) join:

1. **Status changes**: pending → connecting → active
2. **Live Transcript**: Watch messages appear in real-time
   - **Caller** messages (gray, left-aligned)
   - **Agent** messages (primary color, right-aligned)
3. **Turn Counter**: Shows current turn count
4. **Duration Timer**: Shows elapsed time (MM:SS format)
5. **Stop Button**: Red "Stop Session" button to end early

### Step 8: Session Completion

The session ends when:
- Caller detects `[CONVERSATION_END]` marker
- Max turns reached
- 30-second silence timeout
- You click **Stop Session**

After session ends:
1. Status changes to **"ended"**
2. A card appears: "Session Complete - Voice test finished with X turns"
3. Click **View Results** to see the conversation and evaluation

### Step 9: Review Results

The conversation page (`/conversations/{id}`) shows:

1. **Source Badge**: "Voice" (indicates livekit source)
2. **Transcript**: Full conversation with speaker labels
3. **Evaluation Scores**: All metrics including voice-specific ones:
   - Task Completion
   - Instruction Following
   - Conversation Naturalness
   - Hallucination Detection
   - Response Latency
   - Speech Naturalness
   - Turn-Taking Quality
   - Voice Consistency
4. **Pass/Fail**: Based on normalized score >= 6
5. **Judge Reasoning**: LLM explanations for each score

---

## Testing Scenarios

### Scenario A: Basic Voice Flow (Happy Path)

1. Create agent with simple greeting system prompt
2. Create scenario: "Book a restaurant reservation"
3. Create voice run, start session
4. Connect test agent (can use LiveKit playground)
5. Verify:
   - Transcript shows conversation
   - Session ends cleanly
   - Evaluation completes
   - Scores appear

### Scenario B: LiveKit Not Configured

1. Remove `LIVEKIT_URL` from `.env.local`
2. Restart dev server
3. Go to `/runs/new`
4. Verify:
   - Voice card shows "Not configured"
   - Voice card is disabled (can't click)
   - Simulation card is still selectable

### Scenario C: Session Failure

1. Start a voice session
2. Don't connect any agent
3. Wait for timeout (or kill caller agent process)
4. Verify:
   - Status changes to "failed"
   - Error message displayed
   - "Retry Voice Test" button appears

### Scenario D: Manual Stop

1. Start a voice session
2. Connect your agent
3. Let a few turns happen
4. Click "Stop Session"
5. Verify:
   - Session ends immediately
   - Transcript preserved up to stop point
   - Evaluation runs on partial conversation

### Scenario E: Multiple Scenarios

1. Create run with 3 scenarios
2. Verify tabs show all scenarios
3. Start voice test on scenario 1
4. While active, switch to scenario 2 tab
5. Verify you can start independent session
6. Verify each tab tracks its own session state

---

## Filtering Voice Conversations

Voice test conversations can be filtered on the Conversations page:

1. Go to **http://localhost:3000/conversations**
2. Use the **Source** filter dropdown
3. Select **"Voice Test"**
4. Only conversations with `source: "livekit"` appear

---

## Troubleshooting

### Voice Card Stays Disabled

- Check all three LiveKit env vars are set
- Restart dev server after adding env vars
- Check browser console for errors

### Session Stuck in "Pending"

- Caller agent may not be spawning
- Check `CALLER_AGENT_MODE` is set correctly
- If using Docker, ensure image is built
- Check server logs for spawn errors

### No Live Transcript Updates

- SSE connection may have dropped
- Check browser Network tab for `/events` stream
- Refresh the page to reconnect

### Agent Can't Connect

- Token may have expired (1 hour TTL)
- Create a new session for fresh token
- Check LiveKit URL uses `wss://` protocol
- Verify firewall allows WebRTC ports

### Evaluation Missing Voice Metrics

- Ensure voice metrics are seeded: `npm run db:seed`
- Check `audioFeatures` are being extracted
- Voice metrics only appear when `source: "livekit"`

---

## API Testing (Alternative)

You can also test the API endpoints directly:

### Create Session
```bash
curl -X POST http://localhost:3000/api/realtime/sessions/create \
  -H "Content-Type: application/json" \
  -d '{
    "testRunId": "<run-id>",
    "scenarioId": "<scenario-id>",
    "agentId": "<agent-id>"
  }'
```

### Get Status
```bash
curl http://localhost:3000/api/realtime/sessions/<session-id>/status
```

### Stop Session
```bash
curl -X POST http://localhost:3000/api/realtime/sessions/<session-id>/stop
```

### Stream Events
```bash
curl -N http://localhost:3000/api/realtime/sessions/<session-id>/events
```

---

## Quick Test Checklist

- [ ] LiveKit configured (Voice card enabled on `/runs/new`)
- [ ] Can create voice test run
- [ ] Mode badge shows "Voice" on run detail page
- [ ] Can start voice session
- [ ] Connection credentials displayed
- [ ] Status updates work (pending → connecting → active)
- [ ] Live transcript updates appear
- [ ] Can stop session manually
- [ ] Session ends when conversation completes
- [ ] Evaluation runs after session ends
- [ ] Voice metrics appear in results
- [ ] Source filter shows "Voice Test" option
- [ ] Failed sessions show error + retry button
