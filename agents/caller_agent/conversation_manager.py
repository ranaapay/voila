"""Manage conversation state and report turns to Voila."""

import asyncio
import httpx
from dataclasses import dataclass, field
from typing import List, Literal

REPORT_TIMEOUT_SEC = 10.0
REPORT_MAX_ATTEMPTS = 2


@dataclass
class Turn:
    """A single turn in the conversation."""

    role: Literal["caller", "agent"]
    content: str


@dataclass
class ConversationManager:
    """Tracks conversation state and optionally reports to Voila API.

    When report_to_api=False (default), only tracks turns locally.
    The support agent is the sole reporter to avoid duplicate turns.
    """

    session_id: str
    max_turns: int
    api_url: str
    report_to_api: bool = False
    http_client: httpx.AsyncClient | None = None
    turns: List[Turn] = field(default_factory=list)
    ended: bool = False
    end_reason: str = ""

    @property
    def turn_count(self) -> int:
        """Get the current turn count."""
        return len(self.turns)

    @property
    def should_end(self) -> bool:
        """Check if conversation should end based on turn count."""
        return self.turn_count >= self.max_turns

    async def report_turn(self, role: Literal["caller", "agent"], content: str) -> dict:
        """
        Track a conversation turn locally and optionally report to Voila API.

        The support agent is the sole reporter to the API to avoid duplicate turns.
        The caller agent only tracks turns locally for conversation state management.

        Args:
            role: Who spoke ("caller" or "agent")
            content: What was said

        Returns:
            API response with status and optional end information, or local status
        """
        # Check for end marker in content
        is_end_marker = "[CONVERSATION_END]" in content

        # Clean the content (remove end marker for storage)
        clean_content = content.replace("[CONVERSATION_END]", "").strip()

        # Store locally
        self.turns.append(Turn(role=role, content=clean_content))

        # If not reporting to API, just track locally
        if not self.report_to_api:
            if is_end_marker:
                self.ended = True
                self.end_reason = "end_marker"
            return {"status": "active", "turnCount": self.turn_count}

        # Report to API
        url = f"{self.api_url}/api/realtime/agent/transcript"

        client = self.http_client or httpx.AsyncClient(timeout=REPORT_TIMEOUT_SEC)
        try:
            result: dict | None = None
            for attempt in range(1, REPORT_MAX_ATTEMPTS + 1):
                try:
                    response = await client.post(
                        url,
                        json={
                            "sessionId": self.session_id,
                            "role": role,
                            "content": clean_content,
                            "isEndMarker": is_end_marker,
                        },
                        timeout=REPORT_TIMEOUT_SEC,
                    )

                    # If session already ended or failed, gracefully stop
                    if response.status_code == 400:
                        error_data = response.json()
                        error_msg = error_data.get("error", "").lower()
                        if "already ended" in error_msg or "already failed" in error_msg:
                            self.ended = True
                            self.end_reason = "session_already_ended"
                            print("[ConversationManager] Session already ended/failed, stopping")
                            return {"status": "ended", "endReason": "session_already_ended"}

                    response.raise_for_status()
                    result = response.json()
                    break
                except (httpx.TimeoutException, httpx.RequestError) as e:
                    if attempt < REPORT_MAX_ATTEMPTS:
                        print(
                            f"[ConversationManager] report_turn attempt {attempt}/{REPORT_MAX_ATTEMPTS} failed: {e}"
                        )
                        await asyncio.sleep(0.2 * attempt)
                        continue
                    print(
                        f"[ConversationManager] report_turn failed after {REPORT_MAX_ATTEMPTS} attempts: {e}"
                    )
                    return {"status": "active", "reportError": "network_timeout"}
                except Exception as e:
                    print(f"[ConversationManager] report_turn failed (non-fatal): {e}")
                    return {"status": "active", "reportError": "unexpected_error"}

            if result is None:
                return {"status": "active", "reportError": "empty_result"}
        finally:
            if not self.http_client:
                await client.aclose()

        # Check if conversation ended
        if result.get("status") == "ended":
            self.ended = True
            self.end_reason = result.get("endReason", "unknown")

        return result

    def check_end_marker(self, content: str) -> bool:
        """Check if content contains the end marker."""
        return "[CONVERSATION_END]" in content
