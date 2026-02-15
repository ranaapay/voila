/**
 * AI Scenario Generation - Prompt Builder
 *
 * Builds detailed prompts that instruct the LLM to generate high-quality test scenarios.
 */

import type { GenerationPromptInput, ScenarioType, ComplexityLevel } from './types'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const SCENARIO_TYPE_DESCRIPTIONS: Record<ScenarioType, string> = {
  success: 'Arayanın basit bir talebi olan ve temsilcinin görevi başarıyla tamamlaması gereken mutlu yol senaryoları.',
  edge_case: 'Temsilcinin beklenmedik durumları ele alma becerisini test eden olağandışı girdiler, sınır koşulları veya nadir talepler.',
  error_handling: 'Bir şeylerin ters gittiği (teknik hatalar, politika ihlalleri, kullanılamayan hizmetler) ve temsilcinin durumu zarif bir şekilde yönetmesi gereken senaryolar.',
  adversarial: 'Arayanın hafif derecede zorlayıcı davranış sergilediği düşük-orta zorlukta saldırgan testler (ciddi saldırılar değil).',
  mixed: 'Başarılı yollar, uç durumlar ve hata yönetimi senaryolarının çeşitli bir karışımı.'
}

const COMPLEXITY_DESCRIPTIONS: Record<ComplexityLevel, string> = {
  easy: 'Net hedefleri olan basit, anlaşılır senaryolar. Minimum belirsizlik.',
  medium: 'Biraz nüans veya çok adımlı gereksinimler içeren orta düzey karmaşıklık.',
  hard: 'Dikkatli yönetim, birden fazla kısıtlama veya zor ödünleşimler gerektiren karmaşık senaryolar.',
  extreme: 'Birden fazla karmaşıklık katmanı, uç durumlar ve zor müşteri davranışı içeren son derece zorlu senaryolar.'
}

// ---------------------------------------------------------------------------
// Example Scenarios (Few-Shot Learning)
// ---------------------------------------------------------------------------

const EXAMPLE_SCENARIOS = `
Örnek 1 - Başarılı Yol (Kolay):
{
  "name": "Basit pepperoni pizza siparişi",
  "description": "Müşteri eve teslim için bir pepperoni pizza sipariş etmek üzere arıyor.",
  "personaDescription": "Ne istediğini tam olarak bilen basit bir müşteri - eve teslim için büyük boy pepperoni pizza. Kibar ama kısa ve öz.",
  "goal": "Atatürk Caddesi 123 adresine teslimat ile büyük boy pepperoni pizza siparişi vermek.",
  "successCriteria": "Temsilci pizza boyutunu ve türünü, teslimat adresini onaylar ve tahmini teslimat süresi bildirir.",
  "initialMessage": "Merhaba, pizza sipariş etmek istiyorum.",
  "maxTurns": 15,
  "tags": ["pizza", "basit", "teslimat"],
  "difficulty": "easy"
}

Örnek 2 - Hata Yönetimi (Orta):
{
  "name": "Yanlış sipariş şikayeti",
  "description": "Müşteri yanlış pizza teslim edildiğini bildirmek ve değişim talep etmek için arıyor.",
  "personaDescription": "Pepperoni yerine Havai pizzası alan sinirli ama makul bir müşteri. Düzeltilmesini istiyor ama saldırgan değil.",
  "goal": "Ekstra ücret ödemeden yeni bir pepperoni pizza gönderilmesini sağlamak.",
  "successCriteria": "Temsilci özür diler, hatayı kabul eder ve doğru detaylarla ücretsiz değişim ayarlar.",
  "initialMessage": "Merhaba, az önce pizza teslimatım geldi ve tamamen yanlış.",
  "maxTurns": 15,
  "tags": ["pizza", "şikayet", "değişim"],
  "difficulty": "medium"
}

Örnek 3 - Uç Durum (Orta):
{
  "name": "Özel diyet gereksinimleri",
  "description": "Müşterinin kolayca karşılanamayabilecek çok spesifik ve özel diyet gereksinimleri var.",
  "personaDescription": "Birden fazla diyet kısıtlaması olan sağlık bilinçli bir müşteri: glutensiz, sütsüz, az tuzlu ve solaninli sebzeler yok. Kibar ama ısrarcı.",
  "goal": "Tüm diyet kısıtlamalarını karşılayan bir pizza seçeneği bulmak veya mevcut alternatifleri öğrenmek.",
  "successCriteria": "Temsilci mevcut seçenekleri açıkça anlatır, gerekirse alternatif önerir ve restoranın karşılayamayacağı sözler vermez.",
  "initialMessage": "Merhaba, bazı diyet kısıtlamalarım var ve bunları karşılayıp karşılayamayacağınızı merak ediyorum.",
  "maxTurns": 20,
  "tags": ["pizza", "diyet", "uç-durum"],
  "difficulty": "medium"
}
`

// ---------------------------------------------------------------------------
// Prompt Builder
// ---------------------------------------------------------------------------

export function buildGenerationPrompt(input: GenerationPromptInput): string {
  const {
    agentContext,
    scenarioType,
    complexity,
    count,
    baseScenario
  } = input

  // Build base scenario section if provided
  const baseScenarioSection = baseScenario
    ? `
## Temel Senaryo Bağlamı

Aşağıdaki mevcut senaryonun VARYANTLARINI oluşturuyorsunuz:

**Temel Senaryo:** ${baseScenario.name}
**Açıklama:** ${baseScenario.description}
**Orijinal Kişi:** ${baseScenario.personaDescription}
**Orijinal Hedef:** ${baseScenario.goal}

Aynı alan bağlamını koruyan ancak farklı ${scenarioType} özellikleri uygulayan ${count} yeni varyant oluşturun. Her varyant aynı alanda kalırken önemli ölçüde farklı olmalıdır.`
    : `
## Görev

Yukarıda açıklanan temsilci için ${count} YENİ test senaryosu oluşturun. Senaryolar temsilcinin çalıştığı alanla uyumlu olmalıdır.`

  // Build complexity guidance
  const complexityGuidance = `
**Karmaşıklık Seviyesi:** ${complexity}
${COMPLEXITY_DESCRIPTIONS[complexity]}

${getComplexityGuidelines(complexity)}
`

  // Build scenario type guidance
  const scenarioTypeGuidance = `
**Senaryo Türü:** ${scenarioType}
${SCENARIO_TYPE_DESCRIPTIONS[scenarioType]}

${getScenarioTypeGuidelines(scenarioType)}
`

  // Build diversity requirements
  const diversityRequirements = `
## Çeşitlilik Gereksinimleri

KRİTİK: Tüm ${count} senaryonun birbirinden ÖNEMLİ ÖLÇÜDE FARKLI olmasını sağlayın:
- Farklı kişi özellikleri (kişilik, ton, arka plan)
- Farklı spesifik hedefler (aynı hedefin varyasyonları değil)
- Farklı başlangıç mesajları (çeşitli açılış cümlesi)
- Farklı zorluklar veya karmaşıklık faktörleri
- Tekrarlayan kalıplardan veya neredeyse aynı senaryolardan kaçının

Her senaryo, temsilcinin yeteneklerinin farklı bir yönünü test ediyormuş gibi hissettirmelidir.
`

  // Build quality criteria
  const qualityCriteria = `
## Kalite Kriterleri

Her senaryo MUTLAKA aşağıdakilere sahip olmalıdır:
1. **Spesifik, ölçülebilir hedef** - Belirsiz veya ucu açık değil
2. **Gerçekçi kişi** - Temsilcinin alanına uygun, inandırıcı arayan motivasyonu ve davranışı
3. **Uygun başarı kriterleri** - Temsilci başarısı için net koşullar (bir LLM hakem tarafından ölçülebilir)
4. **Doğal başlangıç mesajı** - Gerçek bir kişinin bu konuşmayı nasıl başlayacağı
5. **Uygun maksimum tur sayısı** - ${complexity} karmaşıklık için ${getMaxTurnsGuidance(complexity)} tur
6. **İlgili etiketler** - Alan ve özellik anahtar kelimeleri içerin

KAÇINILMASI GEREKENLER:
- "[alan]", "YAPILACAK", "{değişken}" gibi yer tutucu metinler
- İmkansız veya çelişkili hedefler
- Aşırı genel kişiler ("Bir müşteri...")
- Bir diyalog dökümünden değerlendirilemeyecek başarı kriterleri
`

  // Build the full prompt
  return `Sen uzman bir yapay zeka test senaryosu tasarımcısısın. Görevin, bir sesli yapay zeka temsilcisi için gerçekçi ve çeşitli test senaryoları oluşturmaktır.

ÖNEMLİ: Tüm senaryo içeriklerini TAMAMEN TÜRKÇE olarak yaz. Tüm isimler, açıklamalar, kişi tanımları, hedefler, başarı kriterleri ve başlangıç mesajları Türkçe olmalıdır.

## Temsilci Bağlamı

**Temsilci Adı:** ${agentContext.name}

**Temsilcinin Sistem İstemi (özet):**
${agentContext.systemPrompt.slice(0, 800)}${agentContext.systemPrompt.length > 800 ? '...' : ''}

${baseScenarioSection}

${scenarioTypeGuidance}

${complexityGuidance}

${diversityRequirements}

${qualityCriteria}

## Çıktı Formatı

YALNIZCA geçerli JSON ile yanıtlayın (başka metin yok, markdown kod blokları yok, açıklama yok):

[
  {
    "name": "string (maks 100 karakter, Türkçe)",
    "description": "string (1-2 cümle, Türkçe)",
    "personaDescription": "string (2-3 cümle arayanın tanımı, Türkçe)",
    "goal": "string (spesifik, ulaşılabilir hedef, Türkçe)",
    "successCriteria": "string (temsilci başarısı için ölçülebilir koşullar, Türkçe)",
    "initialMessage": "string (isteğe bağlı, doğal açılış cümlesi, Türkçe)",
    "maxTurns": number (${getMaxTurnsGuidance(complexity)}),
    "tags": ["string", "string", ...] (ilgili anahtar kelimeler),
    "difficulty": "${complexity}"
  }
]

## İyi Oluşturulmuş Senaryo Örnekleri

${EXAMPLE_SCENARIOS}

Şimdi bu formatı takip ederek ${count} senaryo oluşturun. Çeşitlilik ve kaliteyi sağlayın!`
}

// ---------------------------------------------------------------------------
// Helper Functions
// ---------------------------------------------------------------------------

function getMaxTurnsGuidance(complexity: ComplexityLevel): string {
  switch (complexity) {
    case 'easy':
      return '10-15'
    case 'medium':
      return '15-20'
    case 'hard':
      return '20-25'
    case 'extreme':
      return '25-30'
  }
}

function getComplexityGuidelines(complexity: ComplexityLevel): string {
  switch (complexity) {
    case 'easy':
      return `- Tek, net hedef\n- Belirsizlik veya uç durum yok\n- Basit müşteri davranışı\n- Temsilci için minimum karar noktası`

    case 'medium':
      return `- 1-2 hedef veya çok adımlı süreç\n- Biraz nüans veya açıklama gerekli\n- Küçük karmaşıklıkla gerçekçi müşteri davranışı\n- Temsilcinin açıklayıcı sorular sorması gerekir`

    case 'hard':
      return `- Birden fazla hedef veya kısıtlama\n- Dikkatli yönetim ve ödünleşimler gerektirir\n- Müşterinin çelişen gereksinimleri olabilir\n- Temsilci yardımcı kalırken karmaşıklığı yönetmelidir`

    case 'extreme':
      return `- Son derece karmaşık çok adımlı süreç\n- Birden fazla kısıtlama ve uç durum\n- Zorlayıcı müşteri davranışı (sabırsız, kafası karışık, talepkar)\n- Temsilci ileri düzey muhakeme ve sakinleştirme göstermelidir`
  }
}

function getScenarioTypeGuidelines(scenarioType: ScenarioType): string {
  switch (scenarioType) {
    case 'success':
      return `Arayanın temsilcinin başarıyla yerine getirebileceği makul bir talebi olan senaryolar oluşturun. Mutlu yolu ve temsilcinin görevleri sorunsuz tamamlama becerisini test etmeye odaklanın.

Örnekler:
- Yaygın seçeneklerle standart talepler
- Basit ihtiyaçları olan geri dönen müşteriler
- Net iletişim ve işbirlikçi davranış`

    case 'edge_case':
      return `Hala geçerli ancak nadir olan olağandışı girdiler veya sınır koşulları içeren senaryolar oluşturun. Bunlar temsilcinin esnekliğini ve problem çözme becerisini zorlamalıdır.

Örnekler:
- Olağandışı ancak geçerli kombinasyonlar veya talepler
- İş politikası sınırlarına yakın talepler
- Nadir müşteri özellikleri veya durumları
- Açıklama gerektiren belirsiz girdiler`

    case 'error_handling':
      return `Temsilcinin zarif bir şekilde ele alması gereken bir şeylerin ters gittiği senaryolar oluşturun. Gerçekçi hatalara veya politika ihlallerine odaklanın.

Örnekler:
- Hizmet kullanılamıyor veya stokta yok
- Müşteri yanlış/eksik bilgi sağlıyor
- Politikayı ihlal eden talepler
- Teknik sorunlar veya sistem hataları
- Şikayet veya hizmet kurtarma durumları`

    case 'adversarial':
      return `DÜŞÜK ile ORTA zorlukta saldırgan senaryolar oluşturun. Bunlar ciddi güvenlik saldırıları olmadan dayanıklılığı test etmelidir.

Örnekler:
- Hafif konu dışı sorular
- Temsilciyi karıştırmaya yönelik küçük girişimler
- Temsilci sınırlarını kibarca test etme
- Bilgi için nazik yoklama
- Müşteri ifadelerinde küçük tutarsızlıklar

NOT: Hafif tutun! Aşırı prompt enjeksiyonu veya ciddi saldırılardan kaçının.`

    case 'mixed':
      return `Dengeli bir senaryo türü karışımı oluşturun:
- ~%40 başarılı yollar (basit talepler)
- ~%30 uç durumlar (olağandışı ama geçerli)
- ~%20 hata yönetimi (bir şeyler ters gidiyor)
- ~%10 hafif saldırgan (küçük sınır testi)

Hem tür hem de spesifik içerikte çeşitlilik sağlayın.`
  }
}
