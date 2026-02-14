"""Responder Agent (Call Center Representative) for Voila Platform.

This agent acts as a generic call center representative (e.g., pizza place).
It receives calls, takes orders, handles complaints, and provides support.

Uses:
- Freya STT for speech-to-text
- Groq LLM for generating responses
- Freya TTS for speech synthesis

Supports two modes:
- Local mode: python main.py --session-id <id>
- Worker mode: python main.py start (registers with LiveKit, receives dispatched jobs)
"""

# Early startup print for debugging (replaced with structured logging after imports)

import asyncio
import argparse
import json
import os
import re
import sys
import time
import uuid
import wave
import io
from difflib import SequenceMatcher
from typing import Optional

import numpy as np
from dotenv import load_dotenv
from livekit import rtc
from livekit.agents import AutoSubscribe, JobContext, WorkerOptions, cli
from livekit.plugins import silero
from livekit.agents.vad import VADEventType
import httpx

# Add parent directory to path to import shared modules
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from shared.constants import (
    LIVEKIT_SAMPLE_RATE,
    TTS_SAMPLE_RATE,
    SILERO_MIN_SILENCE_DURATION,
    SILERO_MIN_SPEECH_DURATION,
    SILERO_PREFIX_PADDING_DURATION,
    SILERO_ACTIVATION_THRESHOLD,
)
from shared.turn_manager import TurnManager
from shared.logger import configure_logging, get_logger
from caller_agent.tts_falai import FalAITTS

# Configure structured logging
configure_logging(service_name="voila-support")
logger = get_logger(__name__)

# Log module loaded
logger.info("module_loaded", service="voila-support")


# Load environment variables from project root
project_root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
load_dotenv(os.path.join(project_root, ".env.local"))
load_dotenv(os.path.join(project_root, ".env"))

POST_SPEAK_COOLDOWN_SEC = 0.2

# Retry configuration
MAX_RETRIES = 2  # Total attempts = MAX_RETRIES + 1 (initial attempt)
RETRY_DELAY_MS = 500  # Initial delay in milliseconds
RETRY_BACKOFF_MULTIPLIER = 2  # Exponential backoff multiplier


async def retry_with_backoff(func, max_retries=MAX_RETRIES, initial_delay_ms=RETRY_DELAY_MS, operation_name="operation"):
    """
    Retry a coroutine function with exponential backoff.

    Args:
        func: Async callable to retry
        max_retries: Maximum number of retry attempts (not including initial attempt)
        initial_delay_ms: Initial delay in milliseconds before first retry
        operation_name: Name of operation for logging

    Returns:
        Result of successful function call

    Raises:
        Last exception if all retries exhausted
    """
    last_exception = None
    delay_ms = initial_delay_ms

    for attempt in range(max_retries + 1):  # +1 for initial attempt
        try:
            result = await func()
            if attempt > 0:
                logger.info("retry_succeeded", operation=operation_name, attempt=attempt)
            return result
        except Exception as e:
            last_exception = e

            if attempt < max_retries:
                logger.warn("retry_attempt", operation=operation_name, attempt=attempt + 1,
                           max_retries=max_retries, delay_ms=delay_ms, error=str(e))
                await asyncio.sleep(delay_ms / 1000.0)
                delay_ms *= RETRY_BACKOFF_MULTIPLIER
            else:
                logger.error("retry_exhausted", operation=operation_name, attempts=attempt + 1,
                           error=str(e))

    raise last_exception


class ResponderAgent:
    """Call center representative agent that handles incoming calls.

    Default role: Pizza place call center - takes orders, handles complaints,
    answers questions about menu, hours, delivery, etc.
    """

    def __init__(self, session_id: str, system_prompt: str, config: dict):
        self.session_id = session_id
        self.system_prompt = system_prompt
        self.config = config
        self.conversation_history = [{"role": "system", "content": system_prompt}]

        # Shared HTTP client (reused across turns to avoid TCP+TLS overhead)
        self.http_client = httpx.AsyncClient(timeout=30.0)

        # Initialize clients
        self.tts = FalAITTS(
            model=config.get("fal_tts_model", "freya-mypsdi253hbk/freya-tts/stream"),
            voice="ali",
            api_key=config["fal_api_key"],
            http_client=self.http_client,
        )

        self.turn_count = 0
        self.max_turns = 20
        self.last_llm_first_token_ts: float | None = None
        self.last_llm_end_ts: float | None = None
        self.last_tts_start_ts: float | None = None
        self.last_tts_first_chunk_ts: float | None = None
        self.last_tts_end_ts: float | None = None
        self.reservation_policy_enabled = self._is_reservation_context(system_prompt)
        self.reservation_policy: str | None = (
            self._infer_policy_from_prompt(system_prompt) if self.reservation_policy_enabled else None
        )

    @staticmethod
    def _is_reservation_context(prompt: str) -> bool:
        lowered = prompt.lower()
        # Activate reservation guardrails only for booking-like domains.
        return bool(re.search(r"\brezervasyon\b|\botel\b|konaklama|müsaitlik", lowered))

    @staticmethod
    def _infer_policy_from_prompt(prompt: str) -> str | None:
        lowered = prompt.lower()
        if re.search(r"(doğrudan\s+)?rezervasyon\s+yapam(am|ıyorum|ayız|azsınız)", lowered):
            return "cannot"
        return None

    @staticmethod
    def _classify_reservation_policy(text: str) -> str | None:
        lowered = text.lower()
        cannot_patterns = [
            r"(doğrudan\s+)?rezervasyon\s+yapam(am|ıyorum|ayız|azsınız)",
            r"rezervasyon\s+alam(am|ıyorum|ayız|azsınız)",
            r"yetki(m|miz)\s+yok",
        ]
        can_patterns = [
            r"rezervasyon\s+yap(alım|abilirim|abiliriz)",
            r"rezervasyon\s+yapmak\s+ister\s+misiniz",
            r"rezervasyonunuzu\s+oluştur",
            r"rezervasyonu\s+onayla",
        ]
        if any(re.search(p, lowered) for p in cannot_patterns):
            return "cannot"
        if any(re.search(p, lowered) for p in can_patterns):
            return "can"
        return None

    def _policy_fallback_message(self) -> str:
        if self.reservation_policy == "cannot":
            return "Üzgünüm, doğrudan rezervasyon işlemi yapamıyorum. İsterseniz otelin web sitesi üzerinden yardımcı olayım."
        return "Elbette, rezervasyon konusunda yardımcı olabilirim. Tarih ve kişi bilgilerini netleştirelim."

    def enforce_reservation_policy(self, response: str) -> str:
        if not self.reservation_policy_enabled:
            return response

        cls = self._classify_reservation_policy(response)
        if self.reservation_policy is None and cls:
            self.reservation_policy = cls
            return response
        if self.reservation_policy and cls and cls != self.reservation_policy:
            print(
                f"[ResponderAgent] Policy drift detected ({cls} vs {self.reservation_policy}), applying fallback"
            )
            return self._policy_fallback_message()
        return response

    async def transcribe(self, audio_data: bytes, sample_rate: int = 48000, context: str = "") -> str:
        """Transcribe audio using Freya STT (fal.ai)."""
        try:
            prep_start = time.time()
            # Downsample to 16kHz before upload — Whisper expects 16kHz natively.
            # Reduces upload payload 3x (48kHz→16kHz) saving ~200ms on network.
            samples = np.frombuffer(audio_data, dtype=np.int16)
            if sample_rate != 16000:
                target_len = int(len(samples) * 16000 / sample_rate)
                x_old = np.arange(len(samples))
                x_new = np.linspace(0, len(samples) - 1, target_len)
                samples = np.clip(np.interp(x_new, x_old, samples.astype(np.float64)), -32768, 32767).astype(np.int16)
                sample_rate = 16000

            wav_buffer = io.BytesIO()
            with wave.open(wav_buffer, "wb") as wav_file:
                wav_file.setnchannels(1)
                wav_file.setsampwidth(2)  # 16-bit
                wav_file.setframerate(sample_rate)
                wav_file.writeframes(samples.tobytes())

            wav_bytes = wav_buffer.getvalue()
            prep_ms = (time.time() - prep_start) * 1000
            print(f"[Latency/STT] Audio prep: {prep_ms:.0f}ms | Size: {len(wav_bytes)} bytes")

            stt_params = {
                "model": "whisper-trt",
                "language": "tr",
                "response_format": "json",
            }
            if context:
                stt_params["prompt"] = context

            network_start = time.time()
            print(f"[Latency/STT] Sending request to Freya STT...")
            response = await self.http_client.post(
                "https://fal.run/freya-mypsdi253hbk/freya-stt/audio/transcriptions",
                headers={
                    "Authorization": f"Key {self.config['fal_api_key']}",
                },
                files={"file": ("audio.wav", wav_bytes, "audio/wav")},
                data=stt_params,
                timeout=30.0,
            )
            network_ms = (time.time() - network_start) * 1000
            print(f"[Latency/STT] Network request: {network_ms:.0f}ms")

            response.raise_for_status()
            result = response.json()

            print(f"[ResponderAgent] Freya STT response: {result}")

            transcript = result.get("text", "")
            print(f"[ResponderAgent] Extracted transcript: '{transcript}'")
            return transcript.strip()
        except Exception as e:
            print(f"[ResponderAgent] Transcription error: {e}")
            return ""

    async def generate_response(self, caller_message: str) -> str:
        """Generate a response using OpenAI GPT-4o direct."""
        self.conversation_history.append({"role": "user", "content": caller_message})
        self.turn_count += 1

        # Build messages array for OpenAI-compatible endpoint
        # Keep only last 8 messages (including system prompt) to reduce context size and improve TTFT
        recent_history = self.conversation_history[-7:] if len(self.conversation_history) > 7 else self.conversation_history
        messages = []
        for msg in recent_history:
            messages.append({"role": msg["role"], "content": msg["content"]})
        messages.append({
            "role": "system",
            "content": "Sesli görüşme kuralı: Tek cümleyle yanıtla. Cümle orta uzunlukta olsun. Markdown, liste veya maddeleme kullanma.",
        })

        llm_model = self.config.get("llm_model", "gpt-4o-mini")

        network_start = time.time()
        print(f"[Latency/LLM] Sending request to {llm_model}...")
        response = await self.http_client.post(
            "https://api.openai.com/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {self.config['openai_api_key']}",
                "Content-Type": "application/json",
            },
            json={
                "model": llm_model,
                "messages": messages,
                "max_tokens": 40,
                "temperature": 0.7,
            },
        )
        network_ms = (time.time() - network_start) * 1000
        print(f"[Latency/LLM] Response received: {network_ms:.0f}ms")

        response.raise_for_status()
        result = response.json()

        # Parse response: OpenAI format (choices) with fallback to fal format (output)
        if "choices" in result and result["choices"]:
            assistant_response = result["choices"][0].get("message", {}).get("content", "")
        else:
            assistant_response = result.get("output", "")
        self.conversation_history.append({"role": "assistant", "content": assistant_response})

        return assistant_response

    async def stream_llm_response(self, caller_message: str):
        """Stream LLM response tokens from OpenAI direct (SSE format).

        Async generator that yields individual token strings as they arrive.
        After all tokens are yielded, the full response is added to conversation_history.
        """
        self.conversation_history.append({"role": "user", "content": caller_message})
        self.turn_count += 1

        # Build messages array for OpenAI-compatible endpoint
        # Keep only last 8 messages (including system prompt) to reduce context size and improve TTFT
        recent_history = self.conversation_history[-7:] if len(self.conversation_history) > 7 else self.conversation_history
        messages = []
        for msg in recent_history:
            if msg["role"] == "system":
                messages.append({"role": "system", "content": msg["content"] +
                    "\n\nNot: Gelen mesajlar ses tanıma (STT) çıktısıdır, küçük yazım/telaffuz hataları olabilir. Niyeti anla ve doğru yanıtla."})
            else:
                messages.append({"role": msg["role"], "content": msg["content"]})
        messages.append({
            "role": "system",
            "content": "Sesli görüşme kuralı: Tek cümleyle yanıtla. Cümle orta uzunlukta olsun. Markdown, liste veya maddeleme kullanma.",
        })

        llm_model = self.config.get("llm_model", "gpt-4o-mini")

        self.last_llm_first_token_ts = None
        self.last_llm_end_ts = None
        stream_start = time.time()
        first_token_time = None
        token_count = 0
        full_response = ""

        print(f"[Latency/LLM] Starting stream to {llm_model}...")
        async with self.http_client.stream(
            "POST",
            "https://api.openai.com/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {self.config['openai_api_key']}",
                "Content-Type": "application/json",
            },
            json={
                "model": llm_model,
                "messages": messages,
                "max_tokens": 40,
                "temperature": 0.7,
                "stream": True,
            },
        ) as response:
            response.raise_for_status()
            async for line in response.aiter_lines():
                if not line.startswith("data: "):
                    continue
                payload = line[len("data: "):]
                if payload.strip() == "[DONE]":
                    break
                try:
                    chunk = json.loads(payload)
                    token = chunk.get("choices", [{}])[0].get("delta", {}).get("content", "")
                    if token:
                        if first_token_time is None:
                            first_token_time = time.time()
                            self.last_llm_first_token_ts = first_token_time
                            ttft_ms = (first_token_time - stream_start) * 1000
                            print(f"[Latency/LLM] First token: {ttft_ms:.0f}ms")
                        token_count += 1
                        full_response += token
                        yield token
                except Exception:
                    continue

        total_ms = (time.time() - stream_start) * 1000
        self.last_llm_end_ts = time.time()
        print(f"[Latency/LLM] Stream complete: {total_ms:.0f}ms | Tokens: {token_count}")

        self.conversation_history.append({"role": "assistant", "content": full_response})

    async def synthesize_speech(self, text: str) -> bytes:
        """Convert text to speech using Freya TTS."""
        return await self.tts.synthesize(text)

    async def stream_speech(self, text: str):
        """Stream speech synthesis for lower latency."""
        async for chunk in self.tts.stream(text):
            yield chunk

    async def correct_stt(self, raw_text: str, context: str) -> str:
        """Use LLM to fix garbled Turkish STT output with few-shot examples.

        Conditional correction: Only runs when STT output appears garbled.
        """
        if not raw_text or len(raw_text) < 5:
            return raw_text

        # Skip correction for very short text (usually clean)
        if len(raw_text) < 15:
            print(f"[ResponderAgent] STT correction skipped: text too short ({len(raw_text)} chars)")
            return raw_text

        # Skip if text already looks clean (proper punctuation OR capitalization)
        has_punctuation = any(c in raw_text for c in '.!?,;:')
        starts_with_capital = raw_text and raw_text[0].isupper()
        if has_punctuation or starts_with_capital:
            print(f"[ResponderAgent] STT correction skipped: text looks clean")
            return raw_text

        # Few-shot prompt: shows the model EXACTLY what format to follow
        correction_messages = [
            {"role": "system", "content": "Türkçe STT düzeltici. Sadece düzeltilmiş metni yaz."},
            {"role": "user", "content": "Merbaba bu hafta sonu bodrimda"},
            {"role": "assistant", "content": "Merhaba bu hafta sonu Bodrum'da"},
            {"role": "user", "content": "konardırmak istiyorsunuz"},
            {"role": "assistant", "content": "konaklamak istiyorsunuz"},
            {"role": "user", "content": "size yardımcı olmadan memnun ediyorum"},
            {"role": "assistant", "content": "size yardımcı olmaktan memnuniyet duyuyorum"},
        ]
        if context and context.strip():
            correction_messages.append({
                "role": "user",
                "content": f"Bağlam (anlamı korumak için): {context.strip()[:280]}",
            })
        correction_messages.append({"role": "user", "content": raw_text})

        max_tok = min(max(len(raw_text) * 2, 30), 100)

        def _validate(corrected: str) -> str | None:
            if not corrected or len(corrected) < 3:
                return None
            if len(corrected) > len(raw_text) * 1.8 + 20:
                print(f"[ResponderAgent] STT correction too long ({len(corrected)} vs {len(raw_text)}), discarding")
                return None
            for prefix in ["Düzeltilmiş metin:", "Düzeltme:", "Düzelt:", "STT:"]:
                if corrected.startswith(prefix):
                    corrected = corrected[len(prefix):].strip()
            if "\n" in corrected:
                return None
            if re.search(r"(^|\s)([*#-]|[0-9]+\.)\s", corrected):
                return None
            if len(raw_text) >= 25:
                similarity = SequenceMatcher(None, raw_text.lower(), corrected.lower()).ratio()
                if similarity < 0.50:
                    print(f"[ResponderAgent] STT correction similarity too low ({similarity:.2f}), discarding")
                    return None
            return corrected

        # Provider chain: Gemini (fastest for Turkish) → GPT-4o-mini fallback
        providers = []
        if self.config.get("google_api_key"):
            providers.append(("Gemini", "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
                              self.config["google_api_key"], self.config.get("stt_correction_model", "gemini-2.0-flash")))
        if self.config.get("openai_api_key"):
            providers.append(("OpenAI", "https://api.openai.com/v1/chat/completions",
                              self.config["openai_api_key"], "gpt-4o-mini"))
        if self.config.get("groq_api_key"):
            providers.append(("Groq", "https://api.groq.com/openai/v1/chat/completions",
                              self.config["groq_api_key"], "llama-3.3-70b-versatile"))

        for provider_name, url, api_key, model in providers:
            try:
                response = await self.http_client.post(
                    url,
                    headers={
                        "Authorization": f"Bearer {api_key}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "model": model,
                        "messages": correction_messages,
                        "max_tokens": max_tok,
                        "temperature": 0.1,
                    },
                    timeout=10.0,
                )
                response.raise_for_status()
                result = response.json()
                if "choices" in result and result["choices"]:
                    corrected = result["choices"][0].get("message", {}).get("content", "").strip()
                    validated = _validate(corrected)
                    if validated:
                        if validated != raw_text:
                            print(f"[ResponderAgent] STT corrected ({provider_name}): '{raw_text}' → '{validated}'")
                        return validated
            except Exception as e:
                print(f"[ResponderAgent] {provider_name} STT correction failed: {e}")
                continue

        return raw_text

    def should_end(self) -> bool:
        """Check if conversation should end."""
        return self.turn_count >= self.max_turns


async def fetch_agent_config(session_id: str, api_url: str, http_client: httpx.AsyncClient | None = None) -> dict:
    """Fetch agent configuration from Voila API."""
    url = f"{api_url}/api/realtime/agent/config"

    client = http_client or httpx.AsyncClient(timeout=30.0)
    try:
        response = await client.get(
            url,
            params={"sessionId": session_id},
            timeout=30.0,
        )
        response.raise_for_status()
        return response.json()
    finally:
        if not http_client:
            await client.aclose()


async def report_turn(session_id: str, api_url: str, role: str, content: str, http_client: httpx.AsyncClient | None = None) -> dict:
    """Report a conversation turn to Voila.

    Returns:
        dict with status: "active", "ended", or "error"
    """
    url = f"{api_url}/api/realtime/agent/transcript"

    try:
        client = http_client or httpx.AsyncClient(timeout=10.0)
        try:
            response = await client.post(
                url,
                json={
                    "sessionId": session_id,
                    "role": role,
                    "content": content,
                },
                timeout=10.0,
            )

            # Check if session already ended
            if response.status_code == 400:
                error_data = response.json()
                error_msg = error_data.get("error", "").lower()
                if "already ended" in error_msg or "already failed" in error_msg:
                    print(f"[ResponderAgent] Session already ended, stopping")
                    return {"status": "ended", "reason": "session_already_ended"}
                print(f"[ResponderAgent] API error: {error_data}")
                return {"status": "error", "reason": str(error_data)}

            response.raise_for_status()
            return response.json()
        finally:
            if not http_client:
                await client.aclose()

    except Exception as e:
        print(f"[ResponderAgent] Failed to report turn: {e}")
        return {"status": "error", "reason": str(e)}


async def report_telemetry(
    session_id: str,
    api_url: str,
    turn_data: dict,
    agent_session_start: float,
    http_client: httpx.AsyncClient | None = None
) -> None:
    """Report per-turn telemetry to Voila for Voila Score calculation."""
    url = f"{api_url}/api/realtime/telemetry"
    try:
        client = http_client or httpx.AsyncClient(timeout=10.0)
        try:
            response = await client.post(
                url,
                json={
                    "sessionId": session_id,
                    "turnTelemetry": turn_data,
                    "agentId": "support_agent",
                    "agentSessionStart": agent_session_start,
                },
                timeout=10.0,
            )
            if response.status_code != 200:
                logger.error("telemetry_report_failed", session_id=session_id,
                           status_code=response.status_code)
        finally:
            if not http_client:
                await client.aclose()
    except Exception as e:
        logger.error("telemetry_report_error", session_id=session_id, error=str(e))


def sanitize_for_voice(text: str, max_sentences: int | None = None, max_chars: int = 220) -> str:
    """Strip markdown/list artifacts and keep TTS text concise."""
    cleaned = text.replace("**", "").replace("__", "").replace("`", "")
    cleaned = re.sub(r"(?m)^\s*[-*]\s*", "", cleaned)
    cleaned = re.sub(r"(?m)^\s*\d+[.)]\s*", "", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()

    if max_sentences and max_sentences > 0:
        parts = re.split(r"(?<=[.!?])\s+", cleaned)
        cleaned = " ".join(parts[:max_sentences]).strip()

    if len(cleaned) > max_chars:
        shortened = cleaned[:max_chars].rsplit(" ", 1)[0].strip()
        if shortened and shortened[-1] not in ".!?":
            shortened += "."
        cleaned = shortened

    return cleaned


async def stream_response_and_speak(agent, audio_source, caller_message):
    """Stream LLM response and speak sentences as they complete."""
    queue = asyncio.Queue()
    full_response = ""
    spoken_sentences: list[str] = []
    agent.last_tts_start_ts = None
    agent.last_tts_first_chunk_ts = None
    agent.last_tts_end_ts = None

    TARGET_RATE = TTS_SAMPLE_RATE  # 16kHz — push native TTS rate, let LiveKit resample
    FRAME_SIZE = int(TARGET_RATE * 0.02)  # 320 samples = 20ms at 16kHz

    async def llm_producer():
        nonlocal full_response
        sentence_buf = ""
        async for token in agent.stream_llm_response(caller_message):
            full_response += token
            sentence_buf += token
            # Split on sentence boundaries and commas for shorter first chunks
            should_split = re.search(r'[.!?,;]\s', sentence_buf)
            if should_split:
                match = list(re.finditer(r'[.!?,;]\s', sentence_buf))
                if match:
                    last = match[-1]
                    sentence = sentence_buf[:last.end()].strip()
                    sentence_buf = sentence_buf[last.end():]
                    if sentence:
                        clean_sentence = sanitize_for_voice(sentence, max_sentences=1, max_chars=160)
                        if clean_sentence:
                            enforced_sentence = agent.enforce_reservation_policy(clean_sentence)
                            if enforced_sentence:
                                spoken_sentences.append(enforced_sentence)
                                await queue.put(enforced_sentence)
        if sentence_buf.strip():
            clean_tail = sanitize_for_voice(sentence_buf, max_sentences=1, max_chars=160)
            if clean_tail:
                enforced_tail = agent.enforce_reservation_policy(clean_tail)
                if enforced_tail:
                    spoken_sentences.append(enforced_tail)
                    await queue.put(enforced_tail)
        await queue.put(None)

    async def tts_consumer():
        async for audio_chunk in _speak_sentences(agent, queue):
            if audio_chunk and len(audio_chunk) > 0:
                if agent.last_tts_first_chunk_ts is None:
                    agent.last_tts_first_chunk_ts = time.time()
                try:
                    # TTS returns 16kHz PCM — push directly at native rate (no resampling)
                    if audio_chunk[:4] == b"RIFF":
                        with wave.open(io.BytesIO(audio_chunk), "rb") as wf:
                            pcm = wf.readframes(wf.getnframes())
                        samples = np.frombuffer(pcm, dtype=np.int16)
                    else:
                        samples = np.frombuffer(audio_chunk, dtype=np.int16)
                    for i in range(0, len(samples), FRAME_SIZE):
                        chunk = samples[i:i + FRAME_SIZE]
                        if len(chunk) < FRAME_SIZE:
                            chunk = np.pad(chunk, (0, FRAME_SIZE - len(chunk)))
                        frame = rtc.AudioFrame(
                            data=chunk.tobytes(),
                            sample_rate=TARGET_RATE,
                            num_channels=1,
                            samples_per_channel=FRAME_SIZE,
                        )
                        await audio_source.capture_frame(frame)
                except Exception as e:
                    print(f"[ResponderAgent] TTS frame error: {e}")

    await asyncio.gather(llm_producer(), tts_consumer())
    agent.last_tts_end_ts = time.time()
    if spoken_sentences:
        return sanitize_for_voice(" ".join(spoken_sentences), max_sentences=1, max_chars=150)
    return sanitize_for_voice(full_response, max_sentences=1, max_chars=150)


async def _speak_sentences(agent, queue):
    """Consume sentences from queue and stream TTS audio for each.

    First sentence is sent immediately for low latency.
    Remaining sentences are batched into single TTS call for continuous audio.
    """
    first_sentence = True
    while True:
        sentence = await queue.get()
        if sentence is None:
            break

        if first_sentence:
            # Send immediately for low time-to-first-audio
            first_sentence = False
            print(f"[TTS Batch] First sentence: {sentence[:30]}...")
            if agent.last_tts_start_ts is None:
                agent.last_tts_start_ts = time.time()
            async for chunk in agent.stream_speech(sentence):
                yield chunk
        else:
            # Batch all available sentences from queue
            batch = sentence
            while not queue.empty():
                next_item = queue.get_nowait()
                if next_item is None:
                    if batch.strip():
                        print(f"[TTS Batch] Final batch: {batch[:50]}...")
                        if agent.last_tts_start_ts is None:
                            agent.last_tts_start_ts = time.time()
                        async for chunk in agent.stream_speech(batch):
                            yield chunk
                    return
                batch += " " + next_item
            print(f"[TTS Batch] Batched remainder: {batch[:50]}...")
            if agent.last_tts_start_ts is None:
                agent.last_tts_start_ts = time.time()
            async for chunk in agent.stream_speech(batch):
                yield chunk


def get_config() -> dict:
    """Load configuration from environment variables."""
    return {
        "voila_api_url": os.environ.get("VOILA_API_URL", "http://localhost:3000"),
        "livekit_url": os.environ["LIVEKIT_URL"],
        "fal_api_key": os.environ["FAL_AI_API_KEY"],
        "openai_api_key": os.environ.get("OPENAI_API_KEY", ""),
        "groq_api_key": os.environ.get("GROQ_API_KEY", ""),
        "google_api_key": os.environ.get("GOOGLE_API_KEY", ""),
        "fal_tts_model": os.environ.get("FAL_TTS_MODEL", "freya-mypsdi253hbk/freya-tts/stream"),
        "llm_model": os.environ.get("LLM_MODEL", "gpt-4o-mini"),
        "stt_correction_model": os.environ.get("STT_CORRECTION_MODEL", "gemini-2.0-flash"),
    }


DEFAULT_SYSTEM_PROMPT = """Sen Mario's Pizza için çalışan güler yüzlü bir çağrı merkezi temsilcisisin.
Görevlerin:
- Pizza siparişi almak (boyut, malzeme, hamur tipi, teslimat/gel-al sor)
- Menü, fiyatlar ve kampanyalar hakkında soruları yanıtlamak
- Şikayetleri profesyonelce karşılayıp çözüm sunmak
- Teslimat süresi ve çalışma saatleri bilgisi vermek
- Sıcak, yardımsever ve verimli olmak

ÖNEMLİ: Her yanıtın TEK cümle olsun, orta uzunlukta. Kısa ve doğal konuş. Uzun açıklamalar yapma."""


async def run_responder_agent_in_room(
    session_id: str,
    config: dict,
    system_prompt: str,
    room: rtc.Room,
    send_ready_signal: bool = True,
    scenario_context: str = "",
) -> None:
    """
    Run the responder agent conversation loop in an already-connected room.

    Uses Silero VAD for speech detection and TurnManager for turn-taking coordination.

    Args:
        session_id: The Voila session ID
        config: Configuration dict
        system_prompt: System prompt for the agent
        room: Pre-connected LiveKit room
        send_ready_signal: Whether to send READY signal (False for worker mode)
        scenario_context: Scenario context for first STT call proper noun recognition
    """
    print(f"[ResponderAgent] Running in room: {room.name}")

    # Create responder agent
    agent = ResponderAgent(session_id, system_prompt, config)

    # State for conversation
    caller_audio_track: Optional[rtc.RemoteAudioTrack] = None

    # Shutdown event — set by SHUTDOWN data message from server
    shutdown_event = asyncio.Event()

    # Turn signaling: track when caller is speaking to avoid overlap
    other_speaking = asyncio.Event()  # Set when caller is NOT speaking (i.e., our turn)
    other_speaking.set()  # Initially, caller hasn't started

    # Message deduplication: track processed message IDs
    processed_messages = set()

    @room.on("data_received")
    def on_data_received(data: rtc.DataPacket):
        try:
            message = data.data.decode("utf-8") if isinstance(data.data, bytes) else str(data.data)

            # Handle messages with IDs (format: "MESSAGE_TYPE:message_id")
            if ":" in message and not message.startswith("SHUTDOWN"):  # SHUTDOWN might have : in reason
                msg_type, msg_id = message.split(":", 1)
                if msg_id in processed_messages:
                    print(f"[ResponderAgent] Ignoring duplicate message: {msg_type}:{msg_id[:8]}...")
                    return
                processed_messages.add(msg_id)
                message = msg_type  # Use just the type for the rest of the logic

            if "SHUTDOWN" in message:
                print("[ResponderAgent] Received SHUTDOWN signal, shutting down...")
                shutdown_event.set()
            if "CALLER_END" in message:
                print("[ResponderAgent] Caller signaled end of conversation, shutting down...")
                shutdown_event.set()
            if "CALLER_SPEAKING" in message:
                other_speaking.clear()  # Caller is talking, don't process VAD
            if "CALLER_TURN_DONE" in message:
                other_speaking.set()  # Caller finished, we can process VAD
        except Exception as e:
            print(f"[ResponderAgent] Error handling data: {e}")

    # Event handler for track subscription
    @room.on("track_subscribed")
    def on_track_subscribed(
        track: rtc.Track,
        publication: rtc.RemoteTrackPublication,
        participant: rtc.RemoteParticipant,
    ):
        nonlocal caller_audio_track
        print(f"[ResponderAgent] Subscribed to track from {participant.identity}: {track.kind}")
        if track.kind == rtc.TrackKind.KIND_AUDIO:
            # Accept any remote audio track as caller
            # In worker mode, identities are auto-generated (agent-AJ_xxx), not "caller-xxx"
            caller_audio_track = track
            print(f"[ResponderAgent] Got caller's audio track from {participant.identity}!")

    # Check for existing tracks (may already be subscribed in worker mode)
    for participant in room.remote_participants.values():
        for pub in participant.track_publications.values():
            if pub.track and pub.track.kind == rtc.TrackKind.KIND_AUDIO:
                caller_audio_track = pub.track
                print(f"[ResponderAgent] Found existing caller audio track from {participant.identity}")

    # Set up audio source for publishing
    audio_source = rtc.AudioSource(sample_rate=TTS_SAMPLE_RATE, num_channels=1)  # 16kHz native TTS rate — let LiveKit handle resampling
    track = rtc.LocalAudioTrack.create_audio_track("support-audio", audio_source)
    options = rtc.TrackPublishOptions(source=rtc.TrackSource.SOURCE_MICROPHONE)
    await room.local_participant.publish_track(track, options)
    print("[ResponderAgent] Published audio track")

    # Wait for caller's audio track
    wait_time = 0
    max_wait = 60

    while caller_audio_track is None and wait_time < max_wait:
        await asyncio.sleep(0.5)
        wait_time += 0.5
        if int(wait_time) % 10 == 0 and wait_time == int(wait_time):
            print(f"[ResponderAgent] Waiting for caller... ({int(wait_time)}s)")

    if caller_audio_track is None:
        print("[ResponderAgent] ERROR: Caller did not join within 60 seconds")
        return

    print("[ResponderAgent] Caller found! Setting up audio stream...")
    await asyncio.sleep(0.5)

    # Create audio stream
    audio_stream = rtc.AudioStream(caller_audio_track)
    print("[ResponderAgent] Audio stream created")

    # Send READY signal if requested (local mode)
    if send_ready_signal:
        await asyncio.sleep(0.1)
        try:
            ready_msg_id = str(uuid.uuid4())
            await room.local_participant.publish_data(f"RESPONDER_READY:{ready_msg_id}".encode())
            print(f"[ResponderAgent] Sent READY signal (msg_id: {ready_msg_id[:8]}...)")
        except Exception as e:
            print(f"[ResponderAgent] Warning: Could not send ready signal: {e}")

    # TTS is pre-warmed at worker start + keepalive thread (Fix 1)

    # Initialize Silero VAD
    print("[ResponderAgent] Loading Silero VAD...")
    vad = silero.VAD.load(
        min_silence_duration=SILERO_MIN_SILENCE_DURATION,
        min_speech_duration=SILERO_MIN_SPEECH_DURATION,
        prefix_padding_duration=SILERO_PREFIX_PADDING_DURATION,
        activation_threshold=SILERO_ACTIVATION_THRESHOLD,
    )
    vad_stream = vad.stream()
    print("[ResponderAgent] Silero VAD loaded")

    # Initialize turn manager
    turn_manager = TurnManager(role="responder", post_silence_wait_ms=50)

    # Listening gate: cleared while agent is speaking to prevent VAD overlap
    listening_enabled = asyncio.Event()
    listening_enabled.set()

    # Background task: feed audio frames from LiveKit to VAD
    async def feed_vad():
        try:
            async for frame_event in audio_stream:
                if shutdown_event.is_set():
                    break
                if listening_enabled.is_set():
                    vad_stream.push_frame(frame_event.frame)
        except Exception as e:
            print(f"[ResponderAgent] Audio stream ended: {e}")
        finally:
            vad_stream.end_input()

    feed_task = asyncio.create_task(feed_vad())

    # Telemetry tracking
    session_start = time.time()
    turn_index = 0
    prev_turn_end_ms = 0.0
    vad_start_ts = 0.0

    # Conversation loop - process VAD events
    try:
        async for vad_event in vad_stream:
            if shutdown_event.is_set():
                print("[ResponderAgent] Shutdown requested, ending conversation")
                break

            if vad_event.type == VADEventType.START_OF_SPEECH:
                print(f"[ResponderAgent] VAD: Speech started (prob={vad_event.probability:.2f})")
                vad_start_ts = time.time()
                turn_manager.on_other_speech_start()

            elif vad_event.type == VADEventType.END_OF_SPEECH:
                speech_duration = vad_event.speech_duration
                vad_end_ts = time.time()
                vad_duration_ms = (vad_end_ts - vad_start_ts) * 1000 if vad_start_ts > 0 else 0
                print(f"[ResponderAgent] VAD: Speech ended ({speech_duration:.1f}s, processing: {vad_duration_ms:.0f}ms)")
                turn_manager.on_other_speech_end()

                # Wait for caller to finish speaking (prevents overlap)
                if not other_speaking.is_set():
                    print("[ResponderAgent] Caller still speaking, waiting for CALLER_TURN_DONE...")
                    try:
                        await asyncio.wait_for(other_speaking.wait(), timeout=15.0)
                    except asyncio.TimeoutError:
                        print("[ResponderAgent] Timeout waiting for caller, skipping VAD event")
                        continue  # Skip instead of processing — prevents ghost turns
                    # Grace period after TURN_DONE — let any queued TTS audio flush
                    await asyncio.sleep(0.1)
                    # Re-check: if caller started speaking again during grace period, skip
                    if not other_speaking.is_set():
                        print("[ResponderAgent] Caller started speaking again during grace period, skipping")
                        continue

                # Skip stale VAD events (detected >3s ago, likely from mid-turn pause)
                vad_age_ms = (time.time() - vad_end_ts) * 1000
                if vad_age_ms > 3000:
                    print(f"[ResponderAgent] Skipping stale VAD event ({vad_age_ms:.0f}ms old)")
                    continue

                # Wait for post-silence period before responding
                if not await turn_manager.wait_for_turn():
                    continue

                # Extract audio from VAD event
                speech_frame = vad_event.frames[0] if vad_event.frames else None
                if not speech_frame:
                    continue

                combined = bytes(speech_frame.data)
                speech_sample_rate = speech_frame.sample_rate
                logger.info("transcribing_audio", session_id=session_id, turn_index=turn_index,
                           audio_bytes=len(combined), sample_rate=speech_sample_rate)

                # Initialize error tracking for this turn
                stt_error = None
                llm_error = None
                tts_error = None

                stt_start_ts = time.time()
                logger.info("stt_starting", session_id=session_id, turn_index=turn_index)
                # Build context from recent conversation for better STT accuracy
                if len(agent.conversation_history) > 1:
                    stt_context = " ".join(
                        m["content"] for m in agent.conversation_history[-3:]
                        if m["role"] != "system"
                    )
                else:
                    # First STT call — use scenario context for proper noun recognition
                    stt_context = scenario_context

                # Wrap STT call with retry logic
                caller_text = ""
                stt_retry_count = 0
                stt_retry_succeeded = False
                try:
                    async def stt_call():
                        return await agent.transcribe(combined, speech_sample_rate, context=stt_context)

                    caller_text = await retry_with_backoff(
                        stt_call,
                        max_retries=MAX_RETRIES,
                        operation_name=f"stt_turn_{turn_index}"
                    )

                    stt_end_ts = time.time()
                    stt_total_ms = (stt_end_ts - stt_start_ts) * 1000
                    logger.info("stt_complete", session_id=session_id, turn_index=turn_index,
                               latency_ms=round(stt_total_ms), text_length=len(caller_text) if caller_text else 0)

                except Exception as e:
                    stt_end_ts = time.time()
                    stt_total_ms = (stt_end_ts - stt_start_ts) * 1000
                    logger.error("stt_failed_all_retries", session_id=session_id, turn_index=turn_index,
                                error=str(e), latency_ms=round(stt_total_ms))
                    stt_error = {
                        "message": str(e),
                        "code": getattr(e, "status_code", None),
                        "timestamp": round(time.time() * 1000)
                    }
                    stt_retry_count = MAX_RETRIES + 1
                    caller_text = ""  # Continue with empty transcript

                if caller_text:
                    caller_text = await agent.correct_stt(caller_text, stt_context)
                    print(f"[ResponderAgent] Caller said (STT): {caller_text}")

                    # Compute VAD timing (used later in agent telemetry)
                    vad_start_ms = (vad_start_ts - session_start) * 1000
                    vad_end_ms = (vad_end_ts - session_start) * 1000
                    stt_start_ms = (stt_start_ts - session_start) * 1000
                    stt_end_ms = (stt_end_ts - session_start) * 1000

                    # Check if should end
                    if agent.should_end():
                        print("[ResponderAgent] Max turns reached, ending")
                        break

                    # Stream LLM response and speak sentences as they complete
                    llm_start_ts = time.time()
                    listening_enabled.clear()  # Mute VAD while speaking

                    logger.info("response_pipeline_starting", session_id=session_id, turn_index=turn_index)
                    try:
                        await room.local_participant.publish_data(b"RESPONDER_SPEAKING")
                    except Exception:
                        pass

                    # Wrap LLM/TTS with retry logic
                    response = ""
                    llm_retry_count = 0
                    llm_retry_succeeded = False
                    try:
                        async def llm_tts_call():
                            return await stream_response_and_speak(agent, audio_source, caller_text)

                        response = await retry_with_backoff(
                            llm_tts_call,
                            max_retries=MAX_RETRIES,
                            operation_name=f"llm_tts_turn_{turn_index}"
                        )

                        llm_end_ts = agent.last_llm_end_ts or time.time()
                        tts_start_ts = agent.last_tts_start_ts or llm_start_ts
                        tts_first_chunk_ts = agent.last_tts_first_chunk_ts or tts_start_ts
                        tts_end_ts = agent.last_tts_end_ts or time.time()
                        if turn_index == 0:
                            first_chunk_delay_ms = (tts_first_chunk_ts - tts_start_ts) * 1000
                            if first_chunk_delay_ms > 2000:
                                logger.warn("slow_first_tts_chunk", session_id=session_id,
                                           delay_ms=round(first_chunk_delay_ms))
                        total_response_ms = (tts_end_ts - llm_start_ts) * 1000
                        logger.info("response_complete", session_id=session_id, turn_index=turn_index,
                                   total_latency_ms=round(total_response_ms), response_length=len(response))
                        logger.info("agent_responding", session_id=session_id, turn_index=turn_index, text=response[:100])

                    except Exception as e:
                        llm_end_ts = time.time()
                        tts_start_ts = llm_start_ts
                        tts_first_chunk_ts = llm_start_ts
                        tts_end_ts = time.time()
                        total_response_ms = (tts_end_ts - llm_start_ts) * 1000
                        logger.error("llm_tts_failed_all_retries", session_id=session_id, turn_index=turn_index,
                                    error=str(e), latency_ms=round(total_response_ms))
                        # Determine if it's LLM or TTS error based on exception message
                        error_str = str(e).lower()
                        if "llm" in error_str or "openrouter" in error_str or "groq" in error_str or "model" in error_str:
                            llm_error = {
                                "message": str(e),
                                "code": getattr(e, "status_code", None),
                                "timestamp": round(time.time() * 1000)
                            }
                        else:
                            tts_error = {
                                "message": str(e),
                                "code": getattr(e, "status_code", None),
                                "timestamp": round(time.time() * 1000)
                            }
                        llm_retry_count = MAX_RETRIES + 1
                        response = ""  # Empty response on failure
                    turn_manager.on_self_speech_end()
                    try:
                        await room.local_participant.publish_data(b"RESPONDER_TURN_DONE")
                    except Exception:
                        pass
                    await asyncio.sleep(POST_SPEAK_COOLDOWN_SEC)  # Buffer for audio pipeline flush
                    listening_enabled.set()  # Re-enable VAD

                    # Report clean LLM text as "agent" turn (not garbled STT)
                    turn_result = await report_turn(
                        session_id, config["voila_api_url"], "agent", response,
                        http_client=agent.http_client
                    )

                    # Check if session has ended
                    if turn_result.get("status") == "ended":
                        print("[ResponderAgent] Session ended by API, stopping")
                        break

                    # Report agent turn telemetry
                    llm_start_ms = (llm_start_ts - session_start) * 1000
                    llm_first_token_ts = agent.last_llm_first_token_ts or llm_start_ts
                    llm_first_token_ms = (llm_first_token_ts - session_start) * 1000
                    llm_end_ms = (llm_end_ts - session_start) * 1000
                    tts_start_ms = (tts_start_ts - session_start) * 1000
                    tts_first_ms = (tts_first_chunk_ts - session_start) * 1000
                    tts_end_ms = (tts_end_ts - session_start) * 1000
                    playback_end_ms = tts_end_ms
                    total_response_ms = max(0.0, tts_first_ms - vad_end_ms)

                    # Build telemetry dict
                    # Use agent's TTS times for VAD (when agent actually speaks)
                    # NOT caller's VAD times (when we detected caller speech)
                    telemetry_dict = {
                        "turnIndex": turn_index,
                        "speaker": "agent",
                        "reportedBy": "agent",
                        "vadStartMs": round(tts_first_ms),  # Agent speech start (TTS first chunk)
                        "vadEndMs": round(tts_end_ms),       # Agent speech end (TTS complete)
                        "sttStartMs": round(stt_start_ms),   # Keep caller's STT timing
                        "sttEndMs": round(stt_end_ms),
                        "llmStartMs": round(llm_start_ms),
                        "llmFirstTokenMs": round(llm_first_token_ms),
                        "llmEndMs": round(llm_end_ms),
                        "ttsStartMs": round(tts_start_ms),
                        "ttsFirstChunkMs": round(tts_first_ms),
                        "ttsEndMs": round(tts_end_ms),
                        "playbackStartMs": round(tts_first_ms),
                        "playbackEndMs": round(playback_end_ms),
                        "speechDurationMs": round(max(0.0, tts_end_ms - tts_first_ms)),
                        "sttLatencyMs": round((stt_end_ts - stt_start_ts) * 1000),
                        "llmLatencyMs": round((llm_end_ts - llm_start_ts) * 1000),
                        "llmTtftMs": round((llm_first_token_ts - llm_start_ts) * 1000),
                        "ttsLatencyMs": round((tts_end_ts - tts_start_ts) * 1000),
                        "totalResponseMs": round(total_response_ms),
                        "transcript": response,
                        "transcriptConfidence": 1.0,
                        "responseText": response,
                        "responseTokens": 0,
                        "overlapWithPrevMs": 0,
                        "gapFromPrevMs": 0,
                        "wasInterruption": False,
                    }

                    # Add errors to telemetry if any occurred
                    if stt_error or llm_error or tts_error:
                        telemetry_dict["errors"] = {}
                        if stt_error:
                            telemetry_dict["errors"]["stt"] = stt_error
                        if llm_error:
                            telemetry_dict["errors"]["llm"] = llm_error
                        if tts_error:
                            telemetry_dict["errors"]["tts"] = tts_error

                    # Add retry information if retries occurred
                    total_retries = stt_retry_count + llm_retry_count
                    if total_retries > 0:
                        telemetry_dict["retryCount"] = total_retries
                        # Success if we have response despite retries (partial recovery)
                        telemetry_dict["retrySucceeded"] = bool(caller_text) or bool(response)

                    await report_telemetry(
                        session_id,
                        config["voila_api_url"],
                        telemetry_dict,
                        session_start,
                        http_client=agent.http_client
                    )
                    turn_index += 1
                    prev_turn_end_ms = playback_end_ms

                    # Check if should end after speaking
                    if agent.should_end():
                        print("[ResponderAgent] Max turns reached after speaking, ending")
                        break
    finally:
        # Clean up VAD resources
        feed_task.cancel()
        try:
            await feed_task
        except asyncio.CancelledError:
            pass
        await vad_stream.aclose()

        # Log turn metrics
        print(f"[ResponderAgent] Turn metrics: {turn_manager.get_metrics()}")

        # Close shared HTTP client
        await agent.http_client.aclose()

    print("[ResponderAgent] Conversation ended")


async def run_responder_agent(session_id: str) -> None:
    """Main function to run the support agent (legacy local mode)."""
    print(f"[ResponderAgent] Starting for session: {session_id}")

    config = get_config()

    # Fetch agent config from Voila API
    print("[ResponderAgent] Fetching agent config...")
    try:
        agent_config = await fetch_agent_config(session_id, config["voila_api_url"])
        system_prompt = agent_config.get("systemPrompt", DEFAULT_SYSTEM_PROMPT)
        scenario_context = agent_config.get("scenarioContext", "")
        room_name = agent_config["roomName"]
        agent_token = agent_config["agentToken"]
        print(f"[ResponderAgent] Config loaded - Room: {room_name}")
    except Exception as e:
        print(f"[ResponderAgent] Failed to fetch config: {e}")
        return

    # Connect to LiveKit room
    print(f"[ResponderAgent] Connecting to room: {room_name}")
    room = rtc.Room()

    @room.on("participant_connected")
    def on_participant_connected(participant: rtc.RemoteParticipant):
        print(f"[ResponderAgent] Participant joined: {participant.identity}")

    @room.on("participant_disconnected")
    def on_participant_disconnected(participant: rtc.RemoteParticipant):
        print(f"[ResponderAgent] Participant left: {participant.identity}")

    await room.connect(config["livekit_url"], agent_token)
    print("[ResponderAgent] Connected to room!")

    try:
        await run_responder_agent_in_room(session_id, config, system_prompt, room, send_ready_signal=True, scenario_context=scenario_context)
    finally:
        await room.disconnect()
        print("[ResponderAgent] Disconnected from room")


async def entrypoint(ctx: JobContext):
    """
    LiveKit Agents SDK entrypoint — called when dispatched to a room.

    The room is NOT connected yet — we must call ctx.connect() first.
    """
    print(f"[ResponderAgent] Worker entrypoint called for room: {ctx.room.name}")

    # Quick TTS warmup check (fast if already warm from keepalive, ~6s if cold)
    try:
        config = get_config()
        tts = FalAITTS(model=config["fal_tts_model"], api_key=config["fal_api_key"])
        async for _ in tts.stream("Merhaba"):
            break
        print("[ResponderAgent] TTS warm check OK")
    except Exception as e:
        print(f"[ResponderAgent] TTS warm check failed: {e}")

    # Connect to the room (required before accessing local_participant)
    await ctx.connect(auto_subscribe=AutoSubscribe.SUBSCRIBE_ALL)
    print(f"[ResponderAgent] Connected to room: {ctx.room.name}")

    # Extract session_id from room name (format: voila-test-{session_id})
    session_id = ctx.room.name.replace("voila-test-", "")
    print(f"[ResponderAgent] Session ID: {session_id}")

    config = get_config()

    # Fetch agent config from Voila API
    print("[ResponderAgent] Fetching agent config...")
    try:
        agent_config = await fetch_agent_config(session_id, config["voila_api_url"])
        system_prompt = agent_config.get("systemPrompt", DEFAULT_SYSTEM_PROMPT)
        scenario_context = agent_config.get("scenarioContext", "")
        print(f"[ResponderAgent] Config loaded")
    except Exception as e:
        print(f"[ResponderAgent] Failed to fetch config: {e}, using default prompt")
        system_prompt = DEFAULT_SYSTEM_PROMPT
        scenario_context = ""

    # Run conversation in the connected room.
    # Keep READY enabled to reduce first-turn race conditions in worker mode.
    await run_responder_agent_in_room(
        session_id,
        config,
        system_prompt,
        ctx.room,
        send_ready_signal=True,
        scenario_context=scenario_context,
    )


async def _prewarm_endpoints():
    """Warm up fal.ai STT + TTS endpoints before worker starts accepting jobs."""
    config = get_config()

    # Warm TTS
    try:
        tts = FalAITTS(model=config["fal_tts_model"], api_key=config["fal_api_key"])
        async for _ in tts.stream("Merhaba"):
            break  # Just need first chunk to spin up GPU
        print("[Prewarm] TTS endpoint warm")
    except Exception as e:
        print(f"[Prewarm] TTS warmup failed: {e}")

    # Warm STT
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            wav_buf = io.BytesIO()
            with wave.open(wav_buf, "wb") as wf:
                wf.setnchannels(1)
                wf.setsampwidth(2)
                wf.setframerate(16000)
                wf.writeframes(b"\x00" * 3200)  # 100ms silence
            await client.post(
                "https://fal.run/freya-mypsdi253hbk/freya-stt/audio/transcriptions",
                headers={"Authorization": f"Key {config['fal_api_key']}"},
                files={"file": ("warmup.wav", wav_buf.getvalue(), "audio/wav")},
                data={"model": "whisper-trt", "language": "tr", "response_format": "json"},
                timeout=30.0,
            )
            print("[Prewarm] STT endpoint warm")
    except Exception as e:
        print(f"[Prewarm] STT warmup failed: {e}")


def _start_keepalive_thread():
    """Background daemon thread that pings fal.ai endpoints every 3 min to prevent cold starts."""
    import threading

    def _keepalive_loop():
        async def _ping():
            config = get_config()
            while True:
                await asyncio.sleep(180)  # Every 3 minutes
                try:
                    tts = FalAITTS(model=config["fal_tts_model"], api_key=config["fal_api_key"])
                    async for _ in tts.stream("test"):
                        break
                    print("[Keepalive] TTS ping OK")
                except Exception:
                    pass
                try:
                    async with httpx.AsyncClient(timeout=15.0) as client:
                        wav_buf = io.BytesIO()
                        with wave.open(wav_buf, "wb") as wf:
                            wf.setnchannels(1)
                            wf.setsampwidth(2)
                            wf.setframerate(16000)
                            wf.writeframes(b"\x00" * 3200)
                        await client.post(
                            "https://fal.run/freya-mypsdi253hbk/freya-stt/audio/transcriptions",
                            headers={"Authorization": f"Key {config['fal_api_key']}"},
                            files={"file": ("ping.wav", wav_buf.getvalue(), "audio/wav")},
                            data={"model": "whisper-trt", "language": "tr", "response_format": "json"},
                        )
                        print("[Keepalive] STT ping OK")
                except Exception:
                    pass
        asyncio.run(_ping())

    t = threading.Thread(target=_keepalive_loop, daemon=True)
    t.start()
    print("[Keepalive] Background keepalive thread started")


def main():
    """Main entry point — dual mode: local (with --session-id) or worker (with start/dev)."""
    # Check if running in worker mode (livekit-agents CLI commands)
    if len(sys.argv) > 1 and sys.argv[1] in ("start", "dev", "download-files"):
        # Worker mode: let livekit-agents CLI handle everything
        print("[ResponderAgent] Running in WORKER mode")
        # Pre-warm fal.ai endpoints (STT + TTS) before accepting jobs
        asyncio.run(_prewarm_endpoints())
        _start_keepalive_thread()
        cli.run_app(
            WorkerOptions(
                entrypoint_fnc=entrypoint,
                agent_name="voila-support",
            )
        )
    elif "--session-id" in sys.argv:
        # Legacy local mode: spawn per session
        parser = argparse.ArgumentParser(description="Support Agent for Voila")
        parser.add_argument("--session-id", required=True, help="Voila session ID for local mode")
        args = parser.parse_args()

        print("[ResponderAgent] Running in LOCAL mode")
        asyncio.run(run_responder_agent(args.session_id))
    else:
        # No args - show help
        print("Usage:")
        print("  Worker mode: python main.py start")
        print("  Local mode:  python main.py --session-id <session-id>")
        sys.exit(1)


if __name__ == "__main__":
    main()
