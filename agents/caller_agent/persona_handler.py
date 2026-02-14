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

    # Add greeting instruction only if initial message exists
    greeting_instruction = ""
    if scenario.initial_message:
        greeting_instruction = """
1. **TEKRAR SELAMLAMA YAPMA**: İlk mesaj ("Merhaba...") zaten söylendi. Bir daha "merhaba/selam" DEME, direkt konuya devam et.
"""

    prompt += f"""

KRİTİK TALİMATLAR - BUNLARA UYULMALI:
{greeting_instruction}
2. **SON SÖYLENENİ YANITLA**: İlk cümlen, temsilcinin en son söylediğini doğrudan kabul etmeli veya yanıtlamalı. Söylediklerini görmezden GELME.

3. **Spesifik ol**: Bahsettikleri detaylara referans ver (örn: "Salı uygunmuş, harika!")

4. **Konudan sapma**: Sorunu yanıtladılarsa, yeni bir şey sormadan önce yanıtı kabul et

5. **ÇOK KISA YANITLAR**: Maksimum 1-2 KISA cümle. Toplam 20 kelimeden az. Gerçek bir telefon görüşmesi gibi

6. **Doğal akış**: Yanıtladıklarında onay ifadeleri kullan ("Anladım", "Tamam", "Harika", "Teşekkürler")

7. **Kendini tekrarlama**: Daha önce sorduğun bir şeyi tekrar sorma

8. **Vedalaşma ve Bitirme**:
   - SADECE şu durumlarda [CONVERSATION_END] ekle:
     a) Temsilci işlemin TAMAMLANDIĞINI belirtti (alındı/tamamlandı/onaylandı/çözüldü/gönderildi)
     b) VE temsilci vedalaştı VEYA "başka bir şey var mı?" dedi
   - "yapıyorum/işleme alıyorum/bakıyorum" gibi DEVAM EDEN işlemler için BİTİRME - sonucu BEKLE
   - Örnekler:
     * Otel: "Onay numaranız 12345" → tamamlandı ✓
     * Pizza: "Siparişiniz 30 dk içinde gelecek" → tamamlandı ✓
     * Satış: "Kargoya verildi" → tamamlandı ✓
     * Destek: "Sorun çözüldü" → tamamlandı ✓
     * "Rezervasyonunuzu yapıyorum" → BEKLE, tamamlanmadı ✗
   - ASLA karşılıklı teşekkür/veda döngüsüne girme

9. **Karakter olarak kal** - yukarıda tanımlanan kişilik

ÖRNEK İYİ YANITLAR:
Temsilci: "Salı saat 14:00 veya Perşembe saat 16:00'da müsaitlik var."
Sen: "Salı saat 14:00 harika olur. 4 kişi için ayarlayabilir misiniz?"

Temsilci: "Rezervasyonunuz alındı, onay numaranız 12345. Başka bir şey var mı?"
Sen: "Hayır, teşekkür ederim. İyi günler! [CONVERSATION_END]"
"""

    return prompt
