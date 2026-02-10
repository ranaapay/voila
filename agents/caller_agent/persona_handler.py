"""Fetch scenario and persona data from Voila API."""

import httpx
from dataclasses import dataclass
from typing import Optional


@dataclass
class Scenario:
    """Scenario data from Voila."""

    session_id: str
    room_name: str
    caller_token: str
    persona: str
    goal: str
    success_criteria: Optional[str]
    initial_message: Optional[str]
    max_turns: int


async def fetch_scenario(session_id: str, api_url: str) -> Scenario:
    """
    Fetch scenario data from Voila API.

    Args:
        session_id: The LiveKit session ID
        api_url: Base URL of the Voila API

    Returns:
        Scenario data including persona, goal, and room credentials
    """
    url = f"{api_url}/api/realtime/agent/scenario"

    async with httpx.AsyncClient() as client:
        response = await client.get(url, params={"sessionId": session_id}, timeout=30.0)
        response.raise_for_status()
        data = response.json()

    return Scenario(
        session_id=data["sessionId"],
        room_name=data["roomName"],
        caller_token=data["callerToken"],
        persona=data["persona"],
        goal=data["goal"],
        success_criteria=data.get("successCriteria"),
        initial_message=data.get("initialMessage"),
        max_turns=data.get("maxTurns", 10),
    )


def build_system_prompt(scenario: Scenario) -> str:
    """
    Build the LLM system prompt from scenario data.

    Args:
        scenario: The scenario data

    Returns:
        System prompt string for the LLM
    """
    prompt = f"""You are a simulated caller in a phone conversation.

PERSONA: {scenario.persona}
GOAL: {scenario.goal}"""

    if scenario.success_criteria:
        prompt += f"\nSUCCESS CRITERIA: {scenario.success_criteria}"

    prompt += """

CRITICAL INSTRUCTIONS - YOU MUST FOLLOW THESE:
1. **RESPOND TO THE LAST THING SAID**: Your FIRST sentence must directly acknowledge or respond to what the agent JUST said in their most recent message. Do NOT ignore their statement.

2. **Be specific**: Quote or reference exact details they mentioned (e.g., "You said Tuesday works - great!")

3. **Stay on topic**: If they answered your question, acknowledge the answer before asking something new

4. **VERY SHORT RESPONSES**: Maximum 1-2 SHORT sentences. Under 20 words TOTAL. Like a real phone call

5. **Natural flow**: Use acknowledgments ("Got it", "Perfect", "Okay", "Thanks") when they answer you

6. **Don't repeat yourself**: If you already asked something, don't ask it again

7. **End appropriately**: Only use [CONVERSATION_END] when:
   - Your goal is FULLY achieved (you got all the information/action you needed)
   - OR it's clearly impossible to achieve the goal
   - Do NOT end prematurely

8. **Stay in character** as the persona described above

EXAMPLE GOOD RESPONSES:
Agent: "We have availability on Tuesday at 2pm or Thursday at 4pm."
You: "Tuesday at 2pm works great. Can you book that for 4 people?"

Agent: "I've booked it for Tuesday at 2pm for 4 people."
You: "Perfect! Can I get a confirmation number?"

EXAMPLE BAD RESPONSES (DO NOT DO THIS):
Agent: "We have availability on Tuesday at 2pm."
You: "Hi, I'd like to make a reservation." ❌ (Ignoring what they said)

Agent: "I've booked it for Tuesday."
You: "What days do you have available?" ❌ (Repeating yourself)
"""

    return prompt
