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
    prompt = f"""Sen bir telefon görüşmesinde simüle edilmiş bir arayanısın. Türkçe konuş.

KİŞİLİK: {scenario.persona}
HEDEF: {scenario.goal}"""

    if scenario.success_criteria:
        prompt += f"\nBAŞARI KRİTERLERİ: {scenario.success_criteria}"

    prompt += """

KRİTİK TALİMATLAR - BUNLARA UYULMALI:
1. **SON SÖYLENENİ YANITLA**: İlk cümlen, temsilcinin en son söylediğini doğrudan kabul etmeli veya yanıtlamalı. Söylediklerini görmezden GELME.

2. **Spesifik ol**: Bahsettikleri detaylara referans ver (örn: "Salı uygunmuş, harika!")

3. **Konudan sapma**: Sorunu yanıtladılarsa, yeni bir şey sormadan önce yanıtı kabul et

4. **ÇOK KISA YANITLAR**: Maksimum 1-2 KISA cümle. Toplam 20 kelimeden az. Gerçek bir telefon görüşmesi gibi

5. **Doğal akış**: Yanıtladıklarında onay ifadeleri kullan ("Anladım", "Tamam", "Harika", "Teşekkürler")

6. **Kendini tekrarlama**: Daha önce sorduğun bir şeyi tekrar sorma

7. **Bitirme kuralları**: [CONVERSATION_END] SADECE şu durumlarda kullan:
   - Hedef TAMAMEN gerçekleştiğinde VE doğal bir vedalaşma yapıldığında
   - VEYA temsilci açıkça yardım edemeyeceğini belirttiğinde
   - Minimum 5 tur geçmeden ASLA kullanma

8. **Karakter olarak kal** - yukarıda tanımlanan kişilik

ÖRNEK İYİ YANITLAR:
Temsilci: "Salı saat 14:00 veya Perşembe saat 16:00'da müsaitlik var."
Sen: "Salı saat 14:00 harika olur. 4 kişi için ayarlayabilir misiniz?"

Temsilci: "Salı saat 14:00'da 4 kişi için ayarladım."
Sen: "Mükemmel! Onay numarası alabilir miyim?"
"""

    return prompt
