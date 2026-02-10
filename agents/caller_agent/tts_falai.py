"""fal.ai TTS plugin for LiveKit Agents.

Supports multiple fal.ai TTS models:
- fal-ai/f5-tts: Zero-shot voice cloning, moderate speed ($0.05/1k chars)
- fal-ai/kokoro/american-english: Fast, low-latency TTS ($0.02/1k chars) - RECOMMENDED for real-time
- fal-ai/orpheus-tts: Emotional expressiveness, slower ($0.05/1k chars)
"""

import asyncio
import io
import os
from typing import AsyncGenerator, Optional

import fal_client
import httpx


class FalAITTS:
    """
    Text-to-Speech using fal.ai models.

    This TTS class converts text to speech using various fal.ai models.
    It produces audio chunks that can be played through LiveKit.
    """

    # Default reference audio for F5 TTS (a sample voice to clone)
    DEFAULT_VOICE_URL = "https://github.com/SWivid/F5-TTS/raw/main/src/f5_tts/infer/examples/basic/basic_ref_en.wav"

    # Model configurations
    MODELS = {
        "fal-ai/f5-tts": {"type": "f5", "uses_voice_cloning": True},
        "fal-ai/kokoro/american-english": {"type": "kokoro", "uses_voice_cloning": False},
        "fal-ai/orpheus-tts": {"type": "orpheus", "uses_voice_cloning": False},
    }

    def __init__(
        self,
        model: str = "fal-ai/kokoro/american-english",  # Default to faster Kokoro
        voice_url: Optional[str] = None,
        api_key: Optional[str] = None,
    ):
        """
        Initialize fal.ai TTS.

        Args:
            model: The fal.ai model to use
                - "fal-ai/kokoro/american-english" (default, fastest)
                - "fal-ai/f5-tts" (voice cloning)
                - "fal-ai/orpheus-tts" (emotional)
            voice_url: URL to reference audio for voice cloning (F5-TTS only)
            api_key: fal.ai API key (defaults to FAL_AI_API_KEY env var)
        """
        self.model = model
        self.voice_url = voice_url or self.DEFAULT_VOICE_URL
        self.api_key = api_key or os.environ.get("FAL_AI_API_KEY")

        if not self.api_key:
            raise ValueError("FAL_AI_API_KEY is required")

        # Get model configuration
        self.model_config = self.MODELS.get(model)
        if not self.model_config:
            print(f"[TTS] Warning: Unknown model {model}, defaulting to Kokoro")
            self.model = "fal-ai/kokoro/american-english"
            self.model_config = self.MODELS[self.model]

        # Set the API key for fal_client
        os.environ["FAL_KEY"] = self.api_key

        print(f"[TTS] Using {self.model} ({self.model_config['type']} engine)")

    async def synthesize(self, text: str) -> bytes:
        """
        Synthesize speech from text.

        Args:
            text: The text to convert to speech

        Returns:
            Audio bytes (WAV format)
        """
        if not text.strip():
            return b""

        # Build arguments based on model type
        if self.model_config["type"] == "f5":
            # F5 TTS requires: gen_text, ref_audio_url, and model_type
            arguments = {
                "gen_text": text,
                "ref_audio_url": self.voice_url,
                "model_type": "F5-TTS",  # Options: "F5-TTS" or "E2-TTS"
            }
        elif self.model_config["type"] == "kokoro":
            # Kokoro TTS is simpler: just text
            arguments = {
                "text": text,
            }
        elif self.model_config["type"] == "orpheus":
            # Orpheus TTS
            arguments = {
                "text": text,
            }
        else:
            # Fallback
            arguments = {"text": text}

        # Use subscribe_async for async operation
        result = await asyncio.get_event_loop().run_in_executor(
            None,
            lambda: fal_client.subscribe(
                self.model,
                arguments=arguments,
                with_logs=False,
            ),
        )

        # Get the audio URL from the result
        # Different models return different response formats
        audio_url = result.get("audio_url")
        if not audio_url:
            audio_file = result.get("audio_file") or result.get("audio")
            if isinstance(audio_file, dict):
                audio_url = audio_file.get("url", "")
            else:
                audio_url = audio_file

        if not audio_url:
            raise ValueError(f"No audio URL in fal.ai response: {result}")

        # Download the audio file
        async with httpx.AsyncClient() as client:
            response = await client.get(audio_url, timeout=30.0)
            response.raise_for_status()
            return response.content

    async def stream(self, text: str) -> AsyncGenerator[bytes, None]:
        """
        Stream synthesized speech.

        Note: fal.ai F5 TTS doesn't support true streaming,
        so we synthesize the full audio and yield it in chunks.

        Args:
            text: The text to convert to speech

        Yields:
            Audio bytes in chunks
        """
        audio_data = await self.synthesize(text)

        # Yield audio in chunks (e.g., 4KB chunks)
        chunk_size = 4096
        for i in range(0, len(audio_data), chunk_size):
            yield audio_data[i : i + chunk_size]
