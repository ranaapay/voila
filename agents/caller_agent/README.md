# Voila Caller Agent

A Python-based caller agent that simulates realistic phone conversations with voice AI agents.

## Overview

This agent connects to LiveKit rooms and interacts with the agent under test using voice. It uses:

- **STT**: Deepgram Nova 2 for transcribing agent speech
- **LLM**: Groq Llama 3.1 8B for generating caller responses
- **TTS**: fal.ai F5 TTS for synthesizing caller speech
- **VAD**: Silero for voice activity detection

## Setup

### Prerequisites

- Python 3.10+
- Required API keys:
  - `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`
  - `DEEPGRAM_API_KEY`
  - `GROQ_API_KEY`
  - `FAL_AI_API_KEY`

### Installation

```bash
# Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt
```

### Environment Variables

Create a `.env.local` file:

```env
VOILA_API_URL=http://localhost:3000
LIVEKIT_URL=wss://your-project.livekit.cloud
LIVEKIT_API_KEY=your_api_key
LIVEKIT_API_SECRET=your_api_secret
DEEPGRAM_API_KEY=your_deepgram_key
GROQ_API_KEY=your_groq_key
FAL_AI_API_KEY=your_fal_key
```

## Usage

### Local Development

```bash
python main.py --session-id <session-id>
```

### Docker

```bash
# Build image
docker build -t voila-caller-agent .

# Run container
docker run \
  -e VOILA_API_URL=http://host.docker.internal:3000 \
  -e LIVEKIT_URL=wss://your-project.livekit.cloud \
  -e LIVEKIT_API_KEY=your_key \
  -e LIVEKIT_API_SECRET=your_secret \
  -e DEEPGRAM_API_KEY=your_key \
  -e GROQ_API_KEY=your_key \
  -e FAL_AI_API_KEY=your_key \
  voila-caller-agent --session-id <session-id>
```

## Architecture

```
main.py                 # Entry point
├── config.py           # Environment configuration
├── persona_handler.py  # Scenario/persona loading from Voila API
├── conversation_manager.py  # Turn tracking and API reporting
└── tts_falai.py       # fal.ai TTS integration
```

## How It Works

1. Agent fetches scenario data from Voila API
2. Connects to LiveKit room using provided credentials
3. Speaks initial message (if provided in scenario)
4. Listens to agent's response via STT
5. Generates contextual reply using LLM with persona
6. Synthesizes and speaks reply via TTS
7. Reports each turn to Voila API
8. Continues until goal reached, max turns hit, or `[CONVERSATION_END]` detected
