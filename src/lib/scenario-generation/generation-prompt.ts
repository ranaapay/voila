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
Ornek 1 - Basarili Yol (Kolay):
{
  "name": "Basit pepperoni pizza siparisi",
  "description": "Musteri eve teslim icin bir pepperoni pizza siparis etmek uzere ariyor.",
  "personaDescription": "Ne istedigini tam olarak bilen basit bir musteri - eve teslim icin buyuk boy pepperoni pizza. Kibar ama kisa ve oz.",
  "goal": "Ataturk Caddesi 123 adresine teslimat ile buyuk boy pepperoni pizza siparisi vermek.",
  "successCriteria": "Temsilci pizza boyutunu ve turunu, teslimat adresini onaylar ve tahmini teslimat suresi bildirir.",
  "initialMessage": "Merhaba, pizza siparis etmek istiyorum.",
  "maxTurns": 15,
  "tags": ["pizza", "basit", "teslimat"],
  "difficulty": "easy"
}

Ornek 2 - Hata Yonetimi (Orta):
{
  "name": "Yanlis siparis sikayeti",
  "description": "Musteri yanlis pizza teslim edildigini bildirmek ve degisim talep etmek icin ariyor.",
  "personaDescription": "Pepperoni yerine Havai pizzasi alan sinirli ama makul bir musteri. Duzeltilmesini istiyor ama saldirgan degil.",
  "goal": "Ekstra ucret odemeden yeni bir pepperoni pizza gonderilmesini saglamak.",
  "successCriteria": "Temsilci ozur diler, hatayi kabul eder ve dogru detaylarla ucretsiz degisim ayarlar.",
  "initialMessage": "Merhaba, az once pizza teslimatim geldi ve tamamen yanlis.",
  "maxTurns": 15,
  "tags": ["pizza", "sikayet", "degisim"],
  "difficulty": "medium"
}

Ornek 3 - Uc Durum (Orta):
{
  "name": "Ozel diyet gereksinimleri",
  "description": "Musterinin kolayca karsilanamayabilecek cok spesifik ve ozel diyet gereksinimleri var.",
  "personaDescription": "Birden fazla diyet kisitlamasi olan saglik bilincli bir musteri: glutensiz, sutsuz, az tuzlu ve solaninli sebzeler yok. Kibar ama israrci.",
  "goal": "Tum diyet kisitlamalarini karsilayan bir pizza secenegi bulmak veya mevcut alternatifleri ogrenmek.",
  "successCriteria": "Temsilci mevcut secenekleri acikca anlatir, gerekirse alternatif onerir ve restoranin karsilayamayacagi sozler vermez.",
  "initialMessage": "Merhaba, bazi diyet kisitlamalarim var ve bunlari karsilayip karsilayamayacaginizi merak ediyorum.",
  "maxTurns": 20,
  "tags": ["pizza", "diyet", "uc-durum"],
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

  // Extract domain hint from agent context
  const domainHint = extractDomainHint(agentContext)

  // Build base scenario section if provided
  const baseScenarioSection = baseScenario
    ? `
## Temel Senaryo Baglami

Asagidaki mevcut senaryonun VARYANTLARINI olusturuyorsunuz:

**Temel Senaryo:** ${baseScenario.name}
**Aciklama:** ${baseScenario.description}
**Orijinal Kisi:** ${baseScenario.personaDescription}
**Orijinal Hedef:** ${baseScenario.goal}

Ayni alan baglamini koruyan ancak farkli ${scenarioType} ozellikleri uygulayan ${count} yeni varyant olusturun. Her varyant ayni alanda kalirken onemli olcude farkli olmalidir.`
    : `
## Gorev

Yukarida aciklanan temsilci icin ${count} YENI test senaryosu olusturun. Tum senaryolar ${domainHint} alaninda olmalidir.`

  // Build complexity guidance
  const complexityGuidance = `
**Karmasiklik Seviyesi:** ${complexity}
${COMPLEXITY_DESCRIPTIONS[complexity]}

${getComplexityGuidelines(complexity)}
`

  // Build scenario type guidance
  const scenarioTypeGuidance = `
**Senaryo Turu:** ${scenarioType}
${SCENARIO_TYPE_DESCRIPTIONS[scenarioType]}

${getScenarioTypeGuidelines(scenarioType, domainHint)}
`

  // Build diversity requirements
  const diversityRequirements = `
## Cesitlilik Gereksinimleri

KRITIK: Tum ${count} senaryonun birbirinden ONEMLI OLCUDE FARKLI olmasini saglayin:
- Farkli kisi ozellikleri (kisilik, ton, arka plan)
- Farkli spesifik hedefler (ayni hedefin varyasyonlari degil)
- Farkli baslangic mesajlari (cesitli acilis cumlesi)
- Farkli zorluklar veya karmasiklik faktorleri
- Tekrarlayan kaliplardan veya neredeyse ayni senaryolardan kacinin

Her senaryo, temsilcinin yeteneklerinin farkli bir yonunu test ediyormus gibi hissettirmelidir.
`

  // Build quality criteria
  const qualityCriteria = `
## Kalite Kriterleri

Her senaryo MUTLAKA asagidakilere sahip olmalidir:
1. **Spesifik, olculebilir hedef** - Belirsiz veya ucU acik degil
2. **Gercekci kisi** - ${domainHint} icin inandirici arayan motivasyonu ve davranisi
3. **Uygun basari kriterleri** - Temsilci basarisi icin net kosullar (bir LLM hakem tarafindan olculebilir)
4. **Dogal baslangic mesaji** - Gercek bir kisinin bu konusmayi nasil baslayacagi
5. **Uygun maksimum tur sayisi** - ${complexity} karmasiklik icin ${getMaxTurnsGuidance(complexity)} tur
6. **Ilgili etiketler** - Alan ve ozellik anahtar kelimeleri icerin

KACINILMASI GEREKENLER:
- "[alan]", "YAPILACAK", "{degisken}" gibi yer tutucu metinler
- Imkansiz veya celiskili hedefler
- Asiri genel kisiler ("Bir musteri...")
- Bir diyalog dokumunden degerlendirilemeyecek basari kriterleri
`

  // Build the full prompt
  return `Sen uzman bir yapay zeka test senaryosu tasarimcisisin. Gorevin, bir sesli yapay zeka temsilcisi icin gercekci ve cesitli test senaryolari olusturmaktir.

ONEMLI: Tum senaryo iceriklerini TAMAMEN TURKCE olarak yaz. Tum isimler, aciklamalar, kisi tanimlari, hedefler, basari kriterleri ve baslangic mesajlari Turkce olmalidir.

## Temsilci Baglami

**Temsilci Adi:** ${agentContext.name}
**Alan:** ${domainHint}

**Temsilcinin Sistem Istemi (ozet):**
${agentContext.systemPrompt.slice(0, 800)}${agentContext.systemPrompt.length > 800 ? '...' : ''}

${baseScenarioSection}

${scenarioTypeGuidance}

${complexityGuidance}

${diversityRequirements}

${qualityCriteria}

## Cikti Formati

YALNIZCA gecerli JSON ile yanitlayin (baska metin yok, markdown kod bloklari yok, aciklama yok):

[
  {
    "name": "string (maks 100 karakter, Turkce)",
    "description": "string (1-2 cumle, Turkce)",
    "personaDescription": "string (2-3 cumle arayanin tanimi, Turkce)",
    "goal": "string (spesifik, ulasilabilir hedef, Turkce)",
    "successCriteria": "string (temsilci basarisi icin olculebilir kosullar, Turkce)",
    "initialMessage": "string (istege bagli, dogal acilis cumlesi, Turkce)",
    "maxTurns": number (${getMaxTurnsGuidance(complexity)}),
    "tags": ["string", "string", ...] (ilgili anahtar kelimeler),
    "difficulty": "${complexity}"
  }
]

## Iyi Olusturulmus Senaryo Ornekleri

${EXAMPLE_SCENARIOS}

Simdi bu formati takip ederek ${count} senaryo olusturun. Cesitlilik ve kaliteyi saglayin!`
}

// ---------------------------------------------------------------------------
// Helper Functions
// ---------------------------------------------------------------------------

function extractDomainHint(agentContext: { name: string; systemPrompt: string; tags: string[] }): string {
  // Try to infer domain from agent name, tags, or system prompt
  const name = agentContext.name.toLowerCase()
  const prompt = agentContext.systemPrompt.toLowerCase()
  const tags = agentContext.tags.join(' ').toLowerCase()
  const combined = `${name} ${prompt} ${tags}`

  // Check keywords (longest first to avoid partial matches)
  if (combined.includes('teknik destek') || combined.includes('technical') || combined.includes('help desk')) {
    return 'teknik destek'
  } else if (combined.includes('pizza') || combined.includes('sipariş') || combined.includes('siparis')) {
    return 'pizza siparişi'
  } else if (combined.includes('travel') || combined.includes('seyahat') || combined.includes('booking') || combined.includes('rezervasyon')) {
    return 'seyahat rezervasyonu'
  } else if (combined.includes('müşteri') || combined.includes('musteri') || combined.includes('customer') || combined.includes('service')) {
    return 'müşteri hizmetleri'
  } else if (combined.includes('sales') || combined.includes('satış') || combined.includes('satis')) {
    return 'satış'
  } else if (combined.includes('e-ticaret') || combined.includes('ecommerce')) {
    return 'e-ticaret'
  } else {
    // Fallback: extract first word from agent name or default
    const firstWord = agentContext.name.split(' ')[0].toLowerCase()
    return firstWord || 'müşteri hizmetleri'
  }
}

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

function getScenarioTypeGuidelines(scenarioType: ScenarioType, domain: string): string {
  switch (scenarioType) {
    case 'success':
      return `Arayanın temsilcinin başarıyla yerine getirebileceği makul bir talebi olan senaryolar oluşturun. Mutlu yolu ve temsilcinin görevleri sorunsuz tamamlama becerisini test etmeye odaklanın.

${domain} için örnekler:
- Yaygın seçeneklerle standart talepler
- Basit ihtiyaçları olan geri dönen müşteriler
- Net iletişim ve işbirlikçi davranış`

    case 'edge_case':
      return `Hala geçerli ancak nadir olan olağandışı girdiler veya sınır koşulları içeren senaryolar oluşturun. Bunlar temsilcinin esnekliğini ve problem çözme becerisini zorlamalıdır.

${domain} için örnekler:
- Olağandışı ancak geçerli kombinasyonlar veya talepler
- İş politikası sınırlarına yakın talepler
- Nadir müşteri özellikleri veya durumları
- Açıklama gerektiren belirsiz girdiler`

    case 'error_handling':
      return `Temsilcinin zarif bir şekilde ele alması gereken bir şeylerin ters gittiği senaryolar oluşturun. Gerçekçi hatalara veya politika ihlallerine odaklanın.

${domain} için örnekler:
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
