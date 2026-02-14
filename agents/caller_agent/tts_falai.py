"""fal.ai TTS plugin for LiveKit Agents.

Supports multiple fal.ai TTS models:
- freya-mypsdi253hbk/freya-tts/stream: Freya TTS streaming (hackathon required, low latency) - DEFAULT
- freya-mypsdi253hbk/freya-tts/generate: Freya TTS non-streaming
- fal-ai/f5-tts: Zero-shot voice cloning, moderate speed ($0.05/1k chars)
- fal-ai/kokoro/american-english: Fast, low-latency TTS ($0.02/1k chars)
- fal-ai/orpheus-tts: Emotional expressiveness, slower ($0.05/1k chars)
"""

import asyncio
import base64
import io
import json
import os
import time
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
        voice: str = "zeynep",  # Turkish-native voice for caller (zeynep=female, ali=male)
        voice_url: Optional[str] = None,
        api_key: Optional[str] = None,
        http_client: Optional[httpx.AsyncClient] = None,
    ):
        """
        Initialize fal.ai TTS.

        Args:
            model: The fal.ai model to use
            voice: Voice to use for Freya TTS (alloy, zeynep, ali)
            voice_url: URL to reference audio for voice cloning (F5-TTS only)
            api_key: fal.ai API key (defaults to FAL_AI_API_KEY env var)
            http_client: Optional shared HTTP client (reused across calls)
        """
        self.voice = voice
        self.model = model
        self.voice_url = voice_url or self.DEFAULT_VOICE_URL
        self.api_key = api_key or os.environ.get("FAL_AI_API_KEY")
        self._http_client = http_client
        self._owns_client = False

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

    @property
    def http_client(self) -> httpx.AsyncClient:
        """Get or create the HTTP client."""
        if self._http_client is None:
            self._http_client = httpx.AsyncClient(timeout=30.0)
            self._owns_client = True
        return self._http_client

    def _build_freya_arguments(self, text: str) -> dict:
        """Build arguments for Freya TTS models."""
        return {
            "input": text,
            "voice": self.voice,  # alloy, zeynep, ali
            "response_format": "pcm",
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
            arguments = {
                "gen_text": text,
                "ref_audio_url": self.voice_url,
                "model_type": "F5-TTS",
            }
        elif self.model_config["type"] == "kokoro":
            arguments = {"text": text}
        elif self.model_config["type"] == "orpheus":
            arguments = {"text": text}
        else:
            arguments = {"text": text}

        result = await asyncio.get_event_loop().run_in_executor(
            None,
            lambda: fal_client.subscribe(
                self.model,
                arguments=arguments,
                with_logs=False,
            ),
        )

        audio_url = result.get("audio_url")
        if not audio_url:
            audio_file = result.get("audio_file") or result.get("audio")
            if isinstance(audio_file, dict):
                audio_url = audio_file.get("url", "")
            else:
                audio_url = audio_file

        if not audio_url:
            raise ValueError(f"No audio URL in fal.ai response: {result}")

        response = await self.http_client.get(audio_url, timeout=30.0)
        response.raise_for_status()
        return response.content

    async def stream(self, text: str) -> AsyncGenerator[bytes, None]:
        """
        Stream synthesized speech using Freya TTS streaming API.

        For Freya streaming model, uses true SSE streaming — yields audio chunks
        as they arrive from the API instead of buffering the entire response.

        Args:
            text: The text to convert to speech

        Yields:
            Audio bytes in chunks (raw PCM from base64 SSE events)
        """
        print(f"[TTS] stream() called with: {text[:30]}... (model_type: {self.model_config['type']})")

        if not text.strip():
            return

        # Freya TTS streaming — true SSE with per-chunk yield
        if self.model_config["type"] == "freya-stream":
            arguments = self._build_freya_arguments(text)
            api_url = f"https://fal.run/{self.model}"
            headers = {
                "Authorization": f"Key {self.api_key}",
                "Content-Type": "application/json",
            }

            stream_start = time.time()
            first_chunk_time = None
            print(f"[TTS] Streaming POST to {api_url}")
            async with self.http_client.stream(
                "POST",
                api_url,
                headers=headers,
                json=arguments,
                timeout=30.0,
            ) as response:
                if response.status_code != 200:
                    await response.aread()
                    raise Exception(f"Freya TTS API error: {response.status_code}")

                content_type = response.headers.get("content-type", "")
                print(f"[TTS] Response status: {response.status_code}, Content-Type: {content_type}")

                if "text/event-stream" in content_type:
                    # True SSE streaming — yield each chunk as it arrives
                    chunk_count = 0
                    total_bytes = 0
                    line_buffer = ""

                    async for raw_chunk in response.aiter_text():
                        line_buffer += raw_chunk
                        # Process complete lines
                        while "\n" in line_buffer:
                            line, line_buffer = line_buffer.split("\n", 1)
                            line = line.strip()
                            if line.startswith("data: "):
                                json_str = line[6:]
                                if json_str:
                                    try:
                                        event_data = json.loads(json_str)
                                        if "sample_rate" in event_data:
                                            self.last_sample_rate = int(event_data["sample_rate"])
                                        if "audio" in event_data:
                                            audio_bytes = base64.b64decode(event_data["audio"])
                                            if first_chunk_time is None:
                                                first_chunk_time = time.time()
                                                ttfc_ms = (first_chunk_time - stream_start) * 1000
                                                print(f"[Latency/TTS] First audio chunk from API: {ttfc_ms:.0f}ms")
                                                # Log format info for first chunk
                                                header = audio_bytes[:4].hex() if len(audio_bytes) >= 4 else audio_bytes.hex()
                                                is_wav = audio_bytes[:4] == b"RIFF"
                                                print(f"[TTS/Debug] First chunk: {len(audio_bytes)} bytes, header={header}, is_wav={is_wav}, sample_rate={self.last_sample_rate}")
                                            chunk_count += 1
                                            total_bytes += len(audio_bytes)
                                            yield audio_bytes
                                    except json.JSONDecodeError:
                                        continue

                    # Process any remaining buffer
                    if line_buffer.strip().startswith("data: "):
                        json_str = line_buffer.strip()[6:]
                        if json_str:
                            try:
                                event_data = json.loads(json_str)
                                if "sample_rate" in event_data:
                                    self.last_sample_rate = int(event_data["sample_rate"])
                                if "audio" in event_data:
                                    audio_bytes = base64.b64decode(event_data["audio"])
                                    chunk_count += 1
                                    total_bytes += len(audio_bytes)
                                    yield audio_bytes
                            except json.JSONDecodeError:
                                pass

                    if chunk_count == 0:
                        raise Exception("No audio data in SSE response")
                    total_ms = (time.time() - stream_start) * 1000
                    print(f"[TTS] Streamed {chunk_count} chunks, total {total_bytes} bytes, sample_rate={self.last_sample_rate}, duration={total_ms:.0f}ms")
                else:
                    # Regular JSON response (non-streaming fallback)
                    await response.aread()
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
                        audio_response = await self.http_client.get(audio_url, timeout=30.0)
                        audio_response.raise_for_status()
                        print(f"[TTS] Downloaded {len(audio_response.content)} bytes")
                        yield audio_response.content
                    else:
                        raise Exception("No audio URL in TTS response")
        else:
            # Fallback: synthesize full audio and chunk it
            audio_data = await self.synthesize(text)

            chunk_size = 4096
            for i in range(0, len(audio_data), chunk_size):
                yield audio_data[i : i + chunk_size]
