"""Configuration management for the caller agent."""

import os
from dataclasses import dataclass


@dataclass
class Config:
    """Configuration for the caller agent."""

    # Voila API
    voila_api_url: str

    # LiveKit
    livekit_url: str
    livekit_api_key: str
    livekit_api_secret: str

    # fal.ai (TTS only)
    fal_api_key: str

    # Direct LLM providers
    openai_api_key: str = ""
    groq_api_key: str = ""
    google_api_key: str = ""

    # Fields with defaults must come last
    llm_model: str = "gpt-4o-mini"
    stt_correction_model: str = "gemini-2.0-flash"
    fal_tts_model: str = "freya-mypsdi253hbk/freya-tts/stream"  # Freya TTS streaming (hackathon required)

    @classmethod
    def from_env(cls) -> "Config":
        """Load configuration from environment variables."""
        return cls(
            voila_api_url=os.environ.get("VOILA_API_URL", "http://localhost:3000"),
            livekit_url=os.environ["LIVEKIT_URL"],
            livekit_api_key=os.environ["LIVEKIT_API_KEY"],
            livekit_api_secret=os.environ["LIVEKIT_API_SECRET"],
            fal_api_key=os.environ["FAL_AI_API_KEY"],
            openai_api_key=os.environ.get("OPENAI_API_KEY", ""),
            groq_api_key=os.environ.get("GROQ_API_KEY", ""),
            google_api_key=os.environ.get("GOOGLE_API_KEY", ""),
            llm_model=os.environ.get("LLM_MODEL", "gpt-4o-mini"),
            stt_correction_model=os.environ.get("STT_CORRECTION_MODEL", "gemini-2.0-flash"),
            fal_tts_model=os.environ.get("FAL_TTS_MODEL", "freya-mypsdi253hbk/freya-tts/stream"),
        )

    def validate(self) -> None:
        """Validate that all required configuration is present."""
        required = [
            ("LIVEKIT_URL", self.livekit_url),
            ("LIVEKIT_API_KEY", self.livekit_api_key),
            ("LIVEKIT_API_SECRET", self.livekit_api_secret),
            ("FAL_AI_API_KEY", self.fal_api_key),
        ]

        missing = [name for name, value in required if not value]
        if missing:
            raise ValueError(f"Missing required environment variables: {', '.join(missing)}")
