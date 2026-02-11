"""Cloudinary upload helper for voice recordings."""

import os
import hashlib
import time
from typing import Optional
import httpx


def get_cloudinary_config() -> Optional[dict]:
    """Get Cloudinary configuration from environment variables."""
    cloud_name = os.environ.get("CLOUDINARY_CLOUD_NAME")
    api_key = os.environ.get("CLOUDINARY_API_KEY")
    api_secret = os.environ.get("CLOUDINARY_API_SECRET")

    if not cloud_name or not api_key or not api_secret:
        return None

    return {
        "cloud_name": cloud_name,
        "api_key": api_key,
        "api_secret": api_secret,
    }


def is_cloudinary_configured() -> bool:
    """Check if Cloudinary is configured."""
    return get_cloudinary_config() is not None


async def upload_audio(
    audio_data: bytes,
    session_id: str,
    role: str = "caller",
    folder: str = "voila-recordings",
) -> Optional[dict]:
    """
    Upload audio to Cloudinary.

    Args:
        audio_data: Raw audio bytes (WAV format)
        session_id: Session ID for naming
        role: "caller" or "agent"
        folder: Cloudinary folder

    Returns:
        Upload result with secure_url, or None if not configured
    """
    config = get_cloudinary_config()
    if not config:
        print("[Cloudinary] Not configured, skipping upload")
        return None

    cloud_name = config["cloud_name"]
    api_key = config["api_key"]
    api_secret = config["api_secret"]

    # Generate public_id
    timestamp = int(time.time())
    public_id = f"{session_id[:8]}_{role}_{timestamp}"

    # Create signature
    params_to_sign = f"folder={folder}&public_id={public_id}&timestamp={timestamp}"
    signature = hashlib.sha256(
        (params_to_sign + api_secret).encode()
    ).hexdigest()

    # Upload
    upload_url = f"https://api.cloudinary.com/v1_1/{cloud_name}/video/upload"

    async with httpx.AsyncClient() as client:
        files = {
            "file": (f"{public_id}.wav", audio_data, "audio/wav"),
        }
        data = {
            "api_key": api_key,
            "timestamp": str(timestamp),
            "signature": signature,
            "folder": folder,
            "public_id": public_id,
        }

        try:
            response = await client.post(
                upload_url,
                files=files,
                data=data,
                timeout=60.0,
            )

            if response.status_code == 200:
                result = response.json()
                print(f"[Cloudinary] Uploaded: {result.get('secure_url')}")
                return {
                    "public_id": result.get("public_id"),
                    "secure_url": result.get("secure_url"),
                    "duration": result.get("duration"),
                    "format": result.get("format"),
                    "bytes": result.get("bytes"),
                }
            else:
                print(f"[Cloudinary] Upload failed: {response.status_code} - {response.text[:200]}")
                return None

        except Exception as e:
            print(f"[Cloudinary] Upload error: {e}")
            return None


async def upload_session_recording(
    session_id: str,
    audio_chunks: list[bytes],
    role: str = "caller",
    sample_rate: int = 16000,
) -> Optional[dict]:
    """
    Combine audio chunks and upload to Cloudinary.

    Args:
        session_id: Session ID
        audio_chunks: List of audio byte chunks
        role: "caller" or "agent"
        sample_rate: Sample rate of the audio

    Returns:
        Upload result or None
    """
    if not audio_chunks:
        return None

    # Combine all chunks
    combined = b"".join(audio_chunks)

    # Check if it's WAV format, if not create WAV header
    if combined[:4] != b"RIFF":
        import wave
        import io

        wav_buffer = io.BytesIO()
        with wave.open(wav_buffer, "wb") as wav_file:
            wav_file.setnchannels(1)
            wav_file.setsampwidth(2)  # 16-bit
            wav_file.setframerate(sample_rate)
            wav_file.writeframes(combined)

        combined = wav_buffer.getvalue()

    return await upload_audio(combined, session_id, role)
