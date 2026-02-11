"""fal.ai TTS plugin for LiveKit Agents.

Supports multiple fal.ai TTS models:
- freya-mypsdi253hbk/freya-tts/stream: Freya TTS streaming (hackathon required, low latency) - DEFAULT
- freya-mypsdi253hbk/freya-tts/generate: Freya TTS non-streaming
- fal-ai/f5-tts: Zero-shot voice cloning, moderate speed ($0.05/1k chars)
- fal-ai/kokoro/american-english: Fast, low-latency TTS ($0.02/1k chars)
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
        "freya-mypsdi253hbk/freya-tts/stream": {"type": "freya-stream", "uses_voice_cloning": False},
        "freya-mypsdi253hbk/freya-tts/generate": {"type": "freya", "uses_voice_cloning": False},
        "fal-ai/f5-tts": {"type": "f5", "uses_voice_cloning": True},
        "fal-ai/kokoro/american-english": {"type": "kokoro", "uses_voice_cloning": False},
        "fal-ai/orpheus-tts": {"type": "orpheus", "uses_voice_cloning": False},
    }

    def __init__(
        self,
        model: str = "freya-mypsdi253hbk/freya-tts/stream",  # Default to Freya TTS streaming (hackathon required)
        voice: str = "alloy",  # Freya voice options: alloy, zeynep, ali
        voice_url: Optional[str] = None,
        api_key: Optional[str] = None,
    ):
        """
        Initialize fal.ai TTS.

        Args:
            model: The fal.ai model to use
                - "freya-mypsdi253hbk/freya-tts/stream" (default, hackathon required, streaming)
                - "freya-mypsdi253hbk/freya-tts/generate" (non-streaming)
                - "fal-ai/kokoro/american-english" (fast)
                - "fal-ai/f5-tts" (voice cloning)
                - "fal-ai/orpheus-tts" (emotional)
            voice: Voice to use for Freya TTS (alloy, zeynep, ali)
            voice_url: URL to reference audio for voice cloning (F5-TTS only)
            api_key: fal.ai API key (defaults to FAL_AI_API_KEY env var)
        """
        self.voice = voice
        self.model = model
        self.voice_url = voice_url or self.DEFAULT_VOICE_URL
        self.api_key = api_key or os.environ.get("FAL_AI_API_KEY")

        if not self.api_key:
            raise ValueError("FAL_AI_API_KEY is required")

        # Get model configuration
        self.model_config = self.MODELS.get(model)
        if not self.model_config:
            print(f"[TTS] Warning: Unknown model {model}, defaulting to Freya TTS streaming")
            self.model = "freya-mypsdi253hbk/freya-tts/stream"
            self.model_config = self.MODELS[self.model]

        # Set the API key for fal_client
        os.environ["FAL_KEY"] = self.api_key

        # Track sample rate reported by the API (updated on each stream() call)
        self.last_sample_rate: int = 16000

        print(f"[TTS] Using {self.model} ({self.model_config['type']} engine)")

    def _build_freya_arguments(self, text: str) -> dict:
        """Build arguments for Freya TTS models."""
        return {
            "input": text,
            "voice": self.voice,  # alloy, zeynep, ali
            "response_format": "wav",
            "speed": 0.95,  # Slightly slower for more natural speech
        }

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

        # For streaming model, collect all chunks
        if self.model_config["type"] == "freya-stream":
            chunks = []
            async for chunk in self.stream(text):
                chunks.append(chunk)
            return b"".join(chunks)

        # Build arguments based on model type
        if self.model_config["type"] == "freya":
            arguments = self._build_freya_arguments(text)
        elif self.model_config["type"] == "f5":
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
        Stream synthesized speech using Freya TTS streaming API.

        For Freya streaming model, uses true streaming with real-time chunks.
        For other models, falls back to synthesize + chunk.

        Args:
            text: The text to convert to speech

        Yields:
            Audio bytes in chunks
        """
        print(f"[TTS] stream() called with: {text[:30]}... (model_type: {self.model_config['type']})")
        import base64
        import queue
        import threading

        if not text.strip():
            return

        # Freya TTS - use direct HTTP API call
        if self.model_config["type"] == "freya-stream":
            arguments = self._build_freya_arguments(text)
            print(f"[TTS] Calling Freya TTS API: {self.model}")

            # Use direct HTTP call as shown in documentation
            api_url = f"https://fal.run/{self.model}"
            headers = {
                "Authorization": f"Key {self.api_key}",
                "Content-Type": "application/json",
            }

            async with httpx.AsyncClient() as client:
                print(f"[TTS] POST to {api_url}")
                response = await client.post(
                    api_url,
                    headers=headers,
                    json=arguments,
                    timeout=30.0,
                )

                print(f"[TTS] Response status: {response.status_code}")
                content_type = response.headers.get("content-type", "")
                print(f"[TTS] Content-Type: {content_type}")

                if response.status_code != 200:
                    raise Exception(f"Freya TTS API error: {response.status_code}")

                raw_text = response.text

                # Handle SSE (Server-Sent Events) format
                if "text/event-stream" in content_type:
                    print(f"[TTS] Parsing SSE response ({len(raw_text)} chars)")
                    import json

                    # Collect all audio chunks from SSE events
                    audio_chunks = []
                    for line in raw_text.split("\n"):
                        line = line.strip()
                        if line.startswith("data: "):
                            json_str = line[6:]  # Remove "data: " prefix
                            if json_str:
                                try:
                                    event_data = json.loads(json_str)
                                    if "audio" in event_data:
                                        audio_b64 = event_data["audio"]
                                        audio_bytes = base64.b64decode(audio_b64)
                                        audio_chunks.append(audio_bytes)
                                    if "sample_rate" in event_data:
                                        self.last_sample_rate = int(event_data["sample_rate"])
                                except json.JSONDecodeError:
                                    continue

                    if audio_chunks:
                        # Combine all chunks into one audio file
                        combined_audio = b"".join(audio_chunks)
                        print(f"[TTS] Got {len(audio_chunks)} SSE chunks, total {len(combined_audio)} bytes, sample_rate={self.last_sample_rate}")
                        yield combined_audio
                    else:
                        raise Exception("No audio data in SSE response")
                else:
                    # Regular JSON response
                    result = response.json()
                    print(f"[TTS] Got result keys: {list(result.keys())}")

                    audio_url = result.get("audio_url")
                    if not audio_url:
                        audio_file = result.get("audio_file") or result.get("audio")
                        if isinstance(audio_file, dict):
                            audio_url = audio_file.get("url", "")
                        else:
                            audio_url = audio_file

                    if audio_url:
                        print(f"[TTS] Downloading audio from {audio_url[:60]}...")
                        audio_response = await client.get(audio_url, timeout=30.0)
                        audio_response.raise_for_status()
                        print(f"[TTS] Downloaded {len(audio_response.content)} bytes")
                        yield audio_response.content
                    else:
                        raise Exception("No audio URL in TTS response")
        else:
            # Fallback: synthesize full audio and chunk it
            audio_data = await self.synthesize(text)

            # Yield audio in chunks (e.g., 4KB chunks)
            chunk_size = 4096
            for i in range(0, len(audio_data), chunk_size):
                yield audio_data[i : i + chunk_size]
