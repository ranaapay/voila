"""LiveKit Agent Worker for Voila Platform.

This agent registers with LiveKit Cloud and handles dispatched voice conversations.
When dispatched to a room, it:
1. Fetches agent configuration from Voila API
2. Uses LiveKit VoiceAssistant for STT → LLM → TTS pipeline
3. Reports conversation turns back to Voila
"""

import asyncio
import os
import sys
import logging
from typing import Annotated

from dotenv import load_dotenv
from livekit.agents import (
    AutoSubscribe,
    JobContext,
    WorkerOptions,
    cli,
    llm,
)
from livekit.plugins import deepgram, openai, silero
import httpx

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("voila_agent")

# Load environment variables
# Get the project root (2 levels up from this file)
project_root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
load_dotenv(os.path.join(project_root, ".env.local"))
load_dotenv(os.path.join(project_root, ".env"))


async def fetch_agent_config(session_id: str) -> dict:
    """Fetch agent configuration from Voila API."""
    api_url = os.environ.get("VOILA_API_URL", "http://localhost:3000")
    url = f"{api_url}/api/realtime/agent/config"

    async with httpx.AsyncClient() as client:
        response = await client.get(
            url,
            params={"sessionId": session_id},
            timeout=30.0,
        )
        response.raise_for_status()
        return response.json()


async def report_transcript(session_id: str, role: str, content: str):
    """Report a conversation turn to Voila API."""
    api_url = os.environ.get("VOILA_API_URL", "http://localhost:3000")
    url = f"{api_url}/api/realtime/agent/transcript"

    async with httpx.AsyncClient() as client:
        try:
            await client.post(
                url,
                json={
                    "sessionId": session_id,
                    "role": role,
                    "content": content,
                },
                timeout=10.0,
            )
        except Exception as e:
            logger.info(f"[VoilaAgent] Failed to report transcript: {e}")


async def entrypoint(ctx: JobContext):
    """
    Called when agent is dispatched to a room.

    This is the main entry point for the LiveKit agent dispatch system.
    """
    logger.info(f"[VoilaAgent] Dispatched to room: {ctx.room.name}")

    # Extract session ID from room name (format: voila-test-{session_id})
    room_name_parts = ctx.room.name.split("-")
    if len(room_name_parts) >= 3:
        session_id = "-".join(room_name_parts[2:])
    else:
        logger.info(f"[VoilaAgent] Invalid room name format: {ctx.room.name}")
        return

    logger.info(f"[VoilaAgent] Session ID: {session_id}")

    # Fetch agent configuration from Voila API (with retries for timing issues)
    config = None
    max_retries = 5
    for attempt in range(max_retries):
        try:
            config = await fetch_agent_config(session_id)
            system_prompt = config["systemPrompt"]
            model = config["model"]
            temperature = config.get("temperature", 0.7)

            logger.info(f"[VoilaAgent] Loaded config - Model: {model}, Temp: {temperature}")
            break

        except Exception as e:
            if attempt < max_retries - 1:
                logger.info(f"[VoilaAgent] Config fetch attempt {attempt + 1} failed, retrying in 1s...")
                await asyncio.sleep(1)
            else:
                logger.info(f"[VoilaAgent] Failed to fetch agent config after {max_retries} attempts: {e}")
                return

    if not config:
        logger.info("[VoilaAgent] No config loaded, aborting")
        return

    # Configure LLM based on model
    initial_ctx = llm.ChatContext()
    initial_ctx.add_message(role="system", content=system_prompt)

    # Map Voila model names to LiveKit LLM providers
    if model.startswith("gpt-"):
        # OpenAI models
        agent_llm = openai.LLM(model=model, temperature=temperature)
    elif model.startswith("gemini-"):
        # Google Gemini - not yet supported by LiveKit
        logger.info(f"[VoilaAgent] Warning: Gemini not supported, using gpt-4o")
        agent_llm = openai.LLM(model="gpt-4o", temperature=temperature)
    else:
        # Groq models (llama, gemma, etc.)
        # Use OpenAI-compatible client with Groq base URL
        agent_llm = openai.LLM(
            model=model,
            temperature=temperature,
            base_url="https://api.groq.com/openai/v1",
            api_key=os.environ.get("GROQ_API_KEY"),
        )

    # Connect to room
    await ctx.connect(auto_subscribe=AutoSubscribe.AUDIO_ONLY)

    logger.info(f"[VoilaAgent] Connected to room")

    # Use LiveKit's VoiceAssistant for full conversation pipeline
    # This handles STT → LLM → TTS automatically
    try:
        from livekit.agents import voice

        assistant = voice.VoiceAssistant(
            vad=silero.VAD.load(),  # Voice Activity Detection
            stt=deepgram.STT(),  # Speech-to-Text
            llm=agent_llm,
            tts=openai.TTS(),  # Text-to-Speech
            chat_ctx=initial_ctx,
        )

        # Hook into conversation events to report transcripts
        @assistant.on("user_speech_committed")
        def on_user_speech(msg: llm.ChatMessage):
            """Called when user finishes speaking."""
            logger.info(f"[VoilaAgent] User said: {msg.content}")
            asyncio.create_task(report_transcript(session_id, "caller", msg.content))

        @assistant.on("agent_speech_committed")
        def on_agent_speech(msg: llm.ChatMessage):
            """Called when agent finishes speaking."""
            logger.info(f"[VoilaAgent] Agent said: {msg.content}")
            asyncio.create_task(report_transcript(session_id, "agent", msg.content))

        # Start the assistant
        assistant.start(ctx.room)

        logger.info(f"[VoilaAgent] Voice assistant started")

        # Wait for participant to join
        participant = await ctx.wait_for_participant()
        logger.info(f"[VoilaAgent] Participant {participant.identity} joined")

        # Keep running until disconnected or max time
        # Use a flag to track if we should keep running
        disconnected = asyncio.Event()

        @ctx.room.on("participant_disconnected")
        def on_disconnect():
            logger.info("[VoilaAgent] Participant disconnected, ending session")
            disconnected.set()

        # Wait for disconnect or timeout (5 minutes)
        try:
            await asyncio.wait_for(disconnected.wait(), timeout=300)
        except asyncio.TimeoutError:
            logger.info("[VoilaAgent] Session timeout reached")

        logger.info("[VoilaAgent] Ending session")

    except ImportError as e:
        logger.info(f"[VoilaAgent] Failed to import voice assistant: {e}")
        logger.info("[VoilaAgent] Make sure livekit-agents is installed with voice support")


if __name__ == "__main__":
    # Run the agent worker
    # This registers with LiveKit Cloud and listens for dispatch events
    # Agent name must match what's configured in the test run for dispatch to work
    agent_name = os.environ.get("LIVEKIT_AGENT_NAME", "")
    if agent_name:
        logger.info(f"[VoilaAgent] Registering with agent_name: {agent_name}")
    else:
        logger.warning("[VoilaAgent] No LIVEKIT_AGENT_NAME set - will accept any dispatch")

    cli.run_app(
        WorkerOptions(
            entrypoint_fnc=entrypoint,
            agent_name=agent_name,
        )
    )
