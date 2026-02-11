"""
Turn-taking coordination for voice conversations.

Tracks whose turn it is to speak, enforces a post-silence wait,
and collects overlap/timing metrics for telemetry.

Usage:
    turn_mgr = TurnManager(role="caller", post_silence_wait_ms=200)

    # When VAD detects speech from the other party
    turn_mgr.on_other_speech_start()
    turn_mgr.on_other_speech_end()

    # Before speaking
    if await turn_mgr.wait_for_turn():
        # Safe to speak
        await speak(response)
        turn_mgr.on_self_speech_end()
"""

from __future__ import annotations

import asyncio
import time
from dataclasses import dataclass, field
from enum import Enum


class TurnState(Enum):
    IDLE = "idle"
    OTHER_SPEAKING = "other_speaking"
    POST_SILENCE = "post_silence"
    SELF_SPEAKING = "self_speaking"


@dataclass
class TurnMetrics:
    total_turns: int = 0
    overlaps_detected: int = 0
    response_times_ms: list[float] = field(default_factory=list)

    @property
    def avg_response_time_ms(self) -> float:
        if not self.response_times_ms:
            return 0.0
        return sum(self.response_times_ms) / len(self.response_times_ms)


class TurnManager:
    """
    Manages turn-taking in a two-party voice conversation.

    Operates locally within a single agent process. Does not coordinate
    across processes - each agent tracks what it hears from the other
    party via VAD events.
    """

    def __init__(self, role: str, post_silence_wait_ms: int = 200):
        self.role = role
        self.post_silence_wait_ms = post_silence_wait_ms
        self.state = TurnState.IDLE
        self.metrics = TurnMetrics()

        self._other_speech_start: float | None = None
        self._other_speech_end: float | None = None
        self._self_speech_start: float | None = None

    def on_other_speech_start(self) -> None:
        """Called when VAD detects the other party started speaking."""
        self._other_speech_start = time.time()
        if self.state == TurnState.SELF_SPEAKING:
            self.metrics.overlaps_detected += 1
            print(f"[TurnManager:{self.role}] Overlap detected!")
        self.state = TurnState.OTHER_SPEAKING

    def on_other_speech_end(self) -> None:
        """Called when VAD detects the other party stopped speaking."""
        self._other_speech_end = time.time()
        self.state = TurnState.POST_SILENCE

    async def wait_for_turn(self) -> bool:
        """
        Wait the post-silence period before responding.

        Returns True if safe to respond, False if other party resumed speaking.
        """
        if self.post_silence_wait_ms > 0:
            await asyncio.sleep(self.post_silence_wait_ms / 1000.0)

        # If other party started speaking during our wait, abort
        if self.state == TurnState.OTHER_SPEAKING:
            print(f"[TurnManager:{self.role}] Other party resumed, aborting turn")
            return False

        self.state = TurnState.SELF_SPEAKING
        self._self_speech_start = time.time()
        return True

    def on_self_speech_end(self) -> None:
        """Called when we finish speaking (after TTS playback)."""
        now = time.time()
        if self._self_speech_start and self._other_speech_end:
            response_time_ms = (self._self_speech_start - self._other_speech_end) * 1000
            self.metrics.response_times_ms.append(response_time_ms)
        self.state = TurnState.IDLE
        self.metrics.total_turns += 1

    def get_metrics(self) -> dict:
        """Return metrics summary for logging/telemetry."""
        return {
            "role": self.role,
            "total_turns": self.metrics.total_turns,
            "overlaps_detected": self.metrics.overlaps_detected,
            "avg_response_time_ms": round(self.metrics.avg_response_time_ms, 1),
            "response_times_ms": [round(t, 1) for t in self.metrics.response_times_ms],
        }
