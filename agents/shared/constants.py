"""
Shared constants for Voila voice agents.

All audio in the system uses these standardized settings.
"""

# Audio format
LIVEKIT_SAMPLE_RATE = 48000  # Hz - LiveKit AudioSource rate
TTS_SAMPLE_RATE = 16000  # Hz - Freya TTS native output rate (confirmed from API)
CHANNELS = 1  # Mono
SAMPLE_WIDTH = 2  # 16-bit (2 bytes per sample)

# Frame settings (at LiveKit rate)
FRAME_DURATION_MS = 20  # 20ms per frame
LIVEKIT_FRAME_SIZE = LIVEKIT_SAMPLE_RATE * FRAME_DURATION_MS // 1000  # 960 samples

# VAD settings
SILENCE_THRESHOLD_FRAMES = 25  # ~500ms of silence at 20ms frames
MIN_SPEECH_FRAMES = 15  # ~300ms minimum speech to process (filter clicks/noise)
MAX_BUFFER_FRAMES = 500  # ~10 seconds max before force process
ENERGY_VAD_THRESHOLD = 300  # Legacy energy-based threshold (RMS)

# Silero VAD settings
SILERO_MIN_SILENCE_DURATION = 0.5  # seconds (0.5s balances latency vs avoiding false triggers from TTS inter-sentence gaps)
SILERO_MIN_SPEECH_DURATION = 0.05  # seconds
SILERO_PREFIX_PADDING_DURATION = 0.5  # seconds before speech start
SILERO_ACTIVATION_THRESHOLD = 0.5
