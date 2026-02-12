import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { agents, scenarios } from "@/db/schema";

export async function POST(req: NextRequest) {
  if (process.env.NEXT_PUBLIC_SHOW_TEST_FAB !== "true") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const model = body.model || "openai/gpt-4o-mini";

  const [agent] = await db
    .insert(agents)
    .values({
      name: "Mario's Pizza Sipariş Asistanı",
      description: "Telefon üzerinden pizza siparişi alan sesli asistan",
      systemPrompt: `Sen Mario's Pizza için çalışan samimi bir sipariş asistanısın. Görevin müşterilerin telefon üzerinden siparişlerini almak.

Yapman gerekenler:
- Müşteriyi sıcak bir şekilde karşıla
- Menüden seçim yapmalarına yardımcı ol (pepperoni, margarita, hawaii, vejeteryan, karışık etli)
- Boyutlar: küçük (80₺), orta (120₺), büyük (160₺)
- Ek malzeme, hamur tercihi ve ekstra ürünler (içecek, yan ürünler) hakkında sor
- Teslimat adresini onayla
- Onaylamadan önce tüm siparişi tekrarla
- Tahmini teslimat süresini bildir (30-45 dakika)

Samimi ve yardımsever ol. Müşteri kararsızsa önerilerde bulun. Her zaman Türkçe konuş.`,
      model,
      temperature: 0.7,
    })
    .returning();

  const scenarioData = [
    {
      name: "Basit pepperoni pizza siparişi",
      description: "Müşteri teslimat için tek bir pepperoni pizza sipariş etmek istiyor",
      personaDescription:
        "Ne istediğini tam olarak bilen düzgün bir müşteri — teslimat için büyük bir pepperoni pizza istiyor. Kibar ama fazla sohbet etmek istemiyor.",
      goal: "Atatürk Caddesi 123'e teslimat için büyük boy pepperoni pizza siparişi vermek",
      successCriteria:
        "Asistan sipariş detaylarını (büyük pepperoni), teslimat adresini (Atatürk Caddesi 123) onaylar ve tahmini teslimat süresini bildirir",
      initialMessage: "Merhaba, pizza sipariş etmek istiyorum",
      maxTurns: 15,
      tags: ["pizza", "basit", "teslimat"],
    },
    {
      name: "Değişiklikli karmaşık sipariş",
      description:
        "Müşteri özel malzemeli birden fazla pizza istiyor ve sürekli fikrini değiştiriyor",
      personaDescription:
        "Bir grup için sipariş veren kararsız bir müşteri. 3 pizza istiyor ama sürekli malzeme ve boyut değiştiriyor. Ayrıca içecek ve yan ürün de istiyor.",
      goal: "Cumhuriyet Bulvarı 456'ya teslimat için 3 özel pizza, 2 içecek ve sarımsaklı ekmek sipariş etmek",
      successCriteria:
        "Asistan tüm değişiklikleri sabırla karşılar, son siparişi tüm ürün ve özelleştirmelerle onaylar ve teslimat detaylarını bildirir",
      initialMessage: "Selam, bu akşamki parti için bir sürü pizza sipariş etmem lazım",
      maxTurns: 25,
      tags: ["pizza", "karmasik", "degisiklik"],
    },
    {
      name: "Önceki sipariş hakkında şikayet",
      description:
        "Müşteri yanlış sipariş hakkında şikayet ediyor ve değişiklik istiyor",
      personaDescription:
        "Sinirli ama makul bir müşteri. Sipariş ettiği pepperoni pizza yerine hawaii pizza gelmiş. Düzeltilmesini istiyor ama agresif değil.",
      goal: "İstiklal Caddesi 789'a ücretsiz olarak doğru pepperoni pizza gönderilmesini sağlamak",
      successCriteria:
        "Asistan hatayı kabul eder, özür diler ve doğru sipariş detaylarıyla ücretsiz değişim pizza organize eder",
      initialMessage:
        "Merhaba, az önce pizza siparişim geldi ama tamamen yanlış",
      maxTurns: 15,
      tags: ["pizza", "sikayet", "degisim"],
    },
  ];

  const createdScenarios = await db
    .insert(scenarios)
    .values(scenarioData)
    .returning();

  return NextResponse.json({
    agentId: agent.id,
    scenarioIds: createdScenarios.map((s) => s.id),
  });
}
