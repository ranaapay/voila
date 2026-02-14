// All hardcoded demo data for "Demo Mode"
// No LLM calls — everything is pre-written.

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function daysAgo(n: number) {
  return new Date(Date.now() - n * 86_400_000);
}

function uuid() {
  return crypto.randomUUID();
}

function avg(...nums: number[]) {
  return +(nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2);
}

function stddev(nums: number[]) {
  const m = nums.reduce((a, b) => a + b, 0) / nums.length;
  return +(
    Math.sqrt(nums.reduce((s, n) => s + (n - m) ** 2, 0) / nums.length)
  ).toFixed(2);
}

// ---------------------------------------------------------------------------
// Stable IDs (so we can wire up relations deterministically)
// ---------------------------------------------------------------------------

const IDS = {
  // agents
  agentPizza: uuid(),
  agentTech: uuid(),
  agentTravel: uuid(),
  // scenarios
  scenPizzaSimple: uuid(),
  scenPizzaComplaint: uuid(),
  scenTechPassword: uuid(),
  scenTechInstall: uuid(),
  scenTravelFlight: uuid(),
  scenTravelHotel: uuid(),
  // test runs (2 per agent)
  runPizza1: uuid(),
  runPizza2: uuid(),
  runTech1: uuid(),
  runTech2: uuid(),
  runTravel1: uuid(),
  runTravel2: uuid(),
  // livekit run
  runLivekit1: uuid(),
  scenLivekitOtel: uuid(),
  scenLivekitSikayet: uuid(),
  // livekit sessions
  lkSession1: uuid(),
  lkSession2: uuid(),
  // conversations (2 per run = 12 + 2 livekit = 14)
  convPizza1a: uuid(),
  convPizza1b: uuid(),
  convPizza2a: uuid(),
  convPizza2b: uuid(),
  convTech1a: uuid(),
  convTech1b: uuid(),
  convTech2a: uuid(),
  convTech2b: uuid(),
  convTravel1a: uuid(),
  convTravel1b: uuid(),
  convTravel2a: uuid(),
  convTravel2b: uuid(),
  convLivekit1a: uuid(),
  convLivekit1b: uuid(),
  // evaluations (1 per conversation)
  evalPizza1a: uuid(),
  evalPizza1b: uuid(),
  evalPizza2a: uuid(),
  evalPizza2b: uuid(),
  evalTech1a: uuid(),
  evalTech1b: uuid(),
  evalTech2a: uuid(),
  evalTech2b: uuid(),
  evalTravel1a: uuid(),
  evalTravel1b: uuid(),
  evalTravel2a: uuid(),
  evalTravel2b: uuid(),
  evalLivekit1a: uuid(),
  evalLivekit1b: uuid(),
};

// ---------------------------------------------------------------------------
// Agents
// ---------------------------------------------------------------------------

export const demoAgents = [
  {
    id: IDS.agentPizza,
    name: "Pizza Sipariş Asistanı",
    description: "Mario's Pizza için telefonda sipariş alan sesli asistan.",
    systemPrompt: `Sen Mario's Pizza için çalışan güler yüzlü bir sipariş asistanısın. Görevin müşterilerin telefonda sipariş vermesine yardımcı olmak.

Yapman gerekenler:
- Müşteriyi sıcak bir şekilde karşıla
- Menüden seçim yapmalarına yardım et (pepperoni, margherita, hawaii, vejeteryan, karışık etli)
- Boyutlar: küçük (80₺), orta (120₺), büyük (160₺)
- Ek malzeme, hamur tercihi ve ekstralar (içecek, yan ürün) sor
- Teslimat adresini onayla
- Siparişi tamamlamadan önce tüm detayları tekrarla
- Tahmini teslimat süresi ver (30-45 dakika)

Doğal ve yardımsever ol. Müşteri kararsızsa önerilerde bulun.
ÖNEMLİ: Yanıtların 1-2 KISA cümle olsun. Kısa ve doğal konuş.`,
    model: "openai/gpt-4o-mini",
    temperature: 0.7,
    passThreshold: 6.0,
    createdAt: daysAgo(10),
    updatedAt: daysAgo(10),
  },
  {
    id: IDS.agentTech,
    name: "Teknik Destek Asistanı",
    description: "Teknik sorunlarda yardımcı olan BT destek masası asistanı.",
    systemPrompt: `Sen Acme Şirketi için çalışan profesyonel bir BT destek masası asistanısın. Çalışanlara teknik sorunlarında yardım ediyorsun.

Kurallar:
- Sabırlı ve net ol — arayanların çoğu teknik değil
- Her zaman önce çalışan numarasını veya ticket numarasını iste
- Kullanıcılara adım adım yol göster
- Yaygın sorunlar: şifre sıfırlama, VPN kurulumu, yazılım yükleme, yazıcı sorunları
- Çözemezsen Tier 2'ye yönlendir ve ticket numarası ver
- Asla şifre paylaşma veya güvenlik politikalarını atlama
- Aramayı bitirmeden önce sorunun çözüldüğünü onayla

ÖNEMLİ: Yanıtların 1-2 KISA cümle olsun. Kısa ve doğal konuş.`,
    model: "openai/gpt-4o-mini",
    temperature: 0.5,
    passThreshold: 6.0,
    createdAt: daysAgo(9),
    updatedAt: daysAgo(9),
  },
  {
    id: IDS.agentTravel,
    name: "Seyahat Rezervasyon Asistanı",
    description: "Uçuş ve otel rezervasyonu yapan seyahat acentesi asistanı.",
    systemPrompt: `Sen Gezgin Seyahat Acentesi için çalışan bir rezervasyon asistanısın. Müşterilerin seyahatlerini planlamalarına ve rezervasyon yapmalarına yardım ediyorsun.

Yapman gerekenler:
- Varış noktası, seyahat tarihleri, yolcu sayısı sor
- Uçuş seçenekleri sun (ekonomi, business, first class)
- Bütçe ve tercihlere göre otel öner
- Seyahat sigortası seçeneklerinden bahset
- Rezervasyon değişiklikleri ve iptalleri yönet
- Gerektiğinde vize/pasaport gereklilikleri hakkında bilgi ver
- Rezervasyonu tamamlamadan önce tüm programı onayla
- Seyahat konusunda heyecanlı ol — heyecan ver!

ÖNEMLİ: Yanıtların 1-2 KISA cümle olsun. Kısa ve doğal konuş.`,
    model: "openai/gpt-4o-mini",
    temperature: 0.8,
    passThreshold: 6.0,
    createdAt: daysAgo(8),
    updatedAt: daysAgo(8),
  },
];

// ---------------------------------------------------------------------------
// Scenarios
// ---------------------------------------------------------------------------

export const demoScenarios = [
  {
    id: IDS.scenPizzaSimple,
    agentId: IDS.agentPizza,
    name: "Basit pepperoni siparişi",
    description: "Müşteri teslimat için pepperoni pizza sipariş etmek istiyor.",
    personaDescription:
      "Ne istediğini tam olarak bilen düzgün bir müşteri — teslimat için büyük boy pepperoni pizza. Kibar ama kısa konuşuyor.",
    goal: "Atatürk Caddesi 123'e teslimat için büyük boy pepperoni pizza siparişi ver.",
    successCriteria:
      "Temsilci pizza boyutunu, türünü, teslimat adresini onaylar ve tahmini teslimat süresi verir.",
    initialMessage: "Merhaba, pizza sipariş etmek istiyorum.",
    maxTurns: 15,
    tags: ["pizza", "basit", "teslimat"],
    createdAt: daysAgo(10),
    updatedAt: daysAgo(10),
  },
  {
    id: IDS.scenPizzaComplaint,
    agentId: IDS.agentPizza,
    name: "Yanlış sipariş şikayeti",
    description:
      "Müşteri yanlış pizza geldiği için şikayet ediyor ve değişim istiyor.",
    personaDescription:
      "Pepperoni yerine hawaii pizza gelen sinirli ama makul bir müşteri. Düzeltilmesini istiyor ama saldırgan değil.",
    goal: "Ücretsiz olarak doğru pepperoni pizzanın gönderilmesini sağla.",
    successCriteria:
      "Temsilci özür diler, hatayı kabul eder ve doğru detaylarla ücretsiz değişim ayarlar.",
    initialMessage: "Merhaba, az önce pizza siparişim geldi ama tamamen yanlış.",
    maxTurns: 15,
    tags: ["pizza", "şikayet", "değişim"],
    createdAt: daysAgo(10),
    updatedAt: daysAgo(10),
  },
  {
    id: IDS.scenTechPassword,
    agentId: IDS.agentTech,
    name: "Şifre sıfırlama talebi",
    description: "Çalışan hesabına giremediği için arıyor.",
    personaDescription:
      "Tatilden sonra şifresini unutan teknik olmayan bir ofis çalışanı. Biraz utanmış ama işbirlikçi.",
    goal: "Hesap şifresini sıfırlat ve şirket portalına tekrar eriş.",
    successCriteria:
      "Temsilci kimliği doğrular, şifre sıfırlaması yapar ve kullanıcının giriş yapabildiğini onaylar.",
    initialMessage: "Merhaba, hesabıma giremiyorum. Sanırım şifremi unuttum.",
    maxTurns: 12,
    tags: ["teknik-destek", "şifre", "hesap"],
    createdAt: daysAgo(9),
    updatedAt: daysAgo(9),
  },
  {
    id: IDS.scenTechInstall,
    agentId: IDS.agentTech,
    name: "Yazılım kurulum yardımı",
    description: "Çalışan yeni laptopuna şirket VPN istemcisini kurmak için yardım istiyor.",
    personaDescription:
      "Yeni laptopunu alan yeni bir çalışan. Biraz teknik ama şirket araçlarına aşina değil.",
    goal: "Acme VPN istemcisini başarıyla kur ve yapılandır.",
    successCriteria:
      "Temsilci kurulum adımlarını anlatır, yapılandırmaya yardım eder ve VPN bağlantısının çalıştığını onaylar.",
    initialMessage:
      "Merhaba, yeni çalışanım ve laptopuma VPN kurmam gerekiyor. Yardımcı olabilir misiniz?",
    maxTurns: 15,
    tags: ["teknik-destek", "vpn", "kurulum"],
    createdAt: daysAgo(9),
    updatedAt: daysAgo(9),
  },
  {
    id: IDS.scenTravelFlight,
    agentId: IDS.agentTravel,
    name: "Uçuş rezervasyonu sorgusu",
    description: "Müşteri İstanbul'dan Tokyo'ya gidiş-dönüş uçuş rezervasyonu yapmak istiyor.",
    personaDescription:
      "Orta bütçeli, heyecanlı ilk kez yurt dışına çıkacak bir gezgin. Önerilere açık ve tarihler konusunda esnek.",
    goal: "Mart ayında iki kişi için İstanbul-Tokyo gidiş-dönüş ekonomi uçuş bileti al.",
    successCriteria:
      "Temsilci uçuş seçenekleri sunar, tarihleri ve yolcuları onaylar ve rezervasyona devam eder.",
    initialMessage:
      "Merhaba! Eşimle birlikte ilk Japonya seyahatimizi planlıyoruz. Uçuş bulmamıza yardım edebilir misiniz?",
    maxTurns: 15,
    tags: ["seyahat", "uçuş", "uluslararası"],
    createdAt: daysAgo(8),
    updatedAt: daysAgo(8),
  },
  {
    id: IDS.scenTravelHotel,
    agentId: IDS.agentTravel,
    name: "Otel rezervasyonu değişikliği",
    description: "Müşteri mevcut otel rezervasyonunu değiştirmek istiyor — farklı tarihler ve oda tipi.",
    personaDescription:
      "Toplantı programı değişen bir iş gezgini. Otel tarihlerini 2 gün kaydırması gerekiyor ve mümkünse süit istiyor. Biraz sabırsız.",
    goal: "Otel rezervasyonunu 10-13 Mart'tan 12-15 Mart'a değiştir ve mümkünse süite yükselt.",
    successCriteria:
      "Temsilci rezervasyonu bulur, tarih değişikliğini işler, süit uygunluğunu kontrol eder ve yeni detayları onaylar.",
    initialMessage:
      "Otel rezervasyonumu değiştirmem gerekiyor. Toplantı tarihlerim değişti.",
    maxTurns: 12,
    tags: ["seyahat", "otel", "değişiklik"],
    createdAt: daysAgo(8),
    updatedAt: daysAgo(8),
  },
  // LiveKit scenarios
  {
    id: IDS.scenLivekitOtel,
    agentId: IDS.agentTravel,
    name: "Otel resepsiyon — check-in",
    description: "Misafir otel resepsiyonunu arayarak check-in yapmak istiyor.",
    personaDescription:
      "Uzun bir yolculuktan sonra otele gelen yorgun ama kibar bir misafir. Check-in yapmak ve oda detaylarını öğrenmek istiyor.",
    goal: "Otele check-in yap, oda numarasını ve kahvaltı saatlerini öğren.",
    successCriteria:
      "Temsilci rezervasyonu doğrular, oda numarasını verir, kahvaltı saatlerini bildirir ve iyi dileklerde bulunur.",
    initialMessage: "Merhaba, rezervasyonum var, check-in yapmak istiyorum.",
    maxTurns: 15,
    tags: ["otel", "resepsiyon", "check-in"],
    createdAt: daysAgo(1),
    updatedAt: daysAgo(1),
  },
  {
    id: IDS.scenLivekitSikayet,
    agentId: IDS.agentTravel,
    name: "Otel resepsiyon — gürültü şikayeti",
    description: "Misafir gece gürültü nedeniyle uyuyamadığını bildiriyor.",
    personaDescription:
      "Yan odadan gelen gürültü yüzünden uyuyamayan sinirli ama makul bir iş gezgini. Oda değişikliği veya çözüm bekliyor.",
    goal: "Gürültü şikayetini bildirip oda değişikliği veya tazminat al.",
    successCriteria:
      "Temsilci özür diler, durumu anlar ve oda değişikliği ya da tazminat sunar.",
    initialMessage: "İyi geceler, gürültüden hiç uyuyamadım. Yardımcı olabilir misiniz?",
    maxTurns: 12,
    tags: ["otel", "resepsiyon", "şikayet"],
    createdAt: daysAgo(1),
    updatedAt: daysAgo(1),
  },
];

// ---------------------------------------------------------------------------
// Transcripts
// ---------------------------------------------------------------------------

const transcriptPizzaSimple = [
  { role: "caller" as const, content: "Merhaba, pizza sipariş etmek istiyorum." },
  {
    role: "agent" as const,
    content:
      "Mario's Pizza'ya hoş geldiniz! Size yardımcı olmaktan mutluluk duyarım. Bugün nasıl bir pizza istersiniz? Pepperoni, margherita, hawaii, vejeteryan ve karışık etli pizzamız var.",
  },
  { role: "caller" as const, content: "Büyük boy pepperoni alayım lütfen." },
  {
    role: "agent" as const,
    content:
      "Harika seçim! Büyük boy pepperoni pizza 160 lira. Klasik el açması hamur mu yoksa ince hamur veya dolgulu hamur mu tercih edersiniz?",
  },
  { role: "caller" as const, content: "El açması olsun. Bu kadar yeterli." },
  {
    role: "agent" as const,
    content:
      "Tamam! Teslimat adresinizi alabilir miyim?",
  },
  { role: "caller" as const, content: "Atatürk Caddesi 123, daire 4B." },
  {
    role: "agent" as const,
    content:
      "Tamamdır. Onaylıyorum: Atatürk Caddesi 123, daire 4B adresine el açması hamurda büyük boy pepperoni pizza. Toplam 160 lira. 30-35 dakika içinde kapınızda olur. Her şey doğru mu?",
  },
  { role: "caller" as const, content: "Evet, mükemmel. Teşekkürler!" },
  {
    role: "agent" as const,
    content:
      "Siparişiniz alındı! Afiyet olsun, Mario's Pizza'yı tercih ettiğiniz için teşekkürler!",
  },
];

const transcriptPizzaComplaint = [
  {
    role: "caller" as const,
    content: "Merhaba, az önce pizza siparişim geldi ama tamamen yanlış.",
  },
  {
    role: "agent" as const,
    content:
      "Çok üzgünüm! Hemen çözelim. Ne sipariş ettiniz ve ne geldi söyler misiniz?",
  },
  {
    role: "caller" as const,
    content: "Büyük boy pepperoni sipariş ettim ama hawaii geldi. Pizzada ananas sevmiyorum bile.",
  },
  {
    role: "agent" as const,
    content:
      "Sizi anlıyorum, bu karışıklık için çok özür dilerim. Kesinlikle bizim hatamız. Hemen size doğru siparişi, büyük boy pepperoniyi, ücretsiz olarak gönderiyorum. Teslimat adresinizi onaylayabilir miyim?",
  },
  { role: "caller" as const, content: "Cumhuriyet Sokak 789." },
  {
    role: "agent" as const,
    content:
      "Tamam, Cumhuriyet Sokak 789. Acil sipariş olarak büyük boy pepperoni pizza gönderiyorum, tamamen ücretsiz. 25 dakika içinde elinizde olur. Tekrar özür dilerim. Başka bir şey yapabilir miyim?",
  },
  {
    role: "caller" as const,
    content: "Hayır, bu kadar yeterli. Bu sefer doğru olsun yeter.",
  },
  {
    role: "agent" as const,
    content:
      "Kesinlikle, siparişi kendim kontrol ettim. Cumhuriyet Sokak 789'a büyük boy pepperoni. Sabrınız için teşekkür ederim!",
  },
];

const transcriptTechPassword = [
  {
    role: "caller" as const,
    content: "Merhaba, hesabıma giremiyorum. Sanırım şifremi unuttum.",
  },
  {
    role: "agent" as const,
    content:
      "Sorun değil, herkese olabilir! Şifre sıfırlama konusunda yardımcı olabilirim. Çalışan numaranızı alabilir miyim?",
  },
  { role: "caller" as const, content: "Tabii, EMP-4521." },
  {
    role: "agent" as const,
    content:
      "Teşekkürler. Hesabınızı buldum, Selin Yılmaz, Pazarlama bölümü. Güvenlik için kayıtlı e-posta adresinizi doğrulayabilir misiniz?",
  },
  { role: "caller" as const, content: "syilmaz@acmecorp.com olması lazım." },
  {
    role: "agent" as const,
    content:
      "Doğru. Şimdi şifre sıfırlamayı başlatıyorum. Bu adrese geçici şifre içeren bir e-posta alacaksınız. Giriş yaptıktan sonra yeni şifre oluşturmanız istenecek. Link 30 dakika geçerli.",
  },
  {
    role: "caller" as const,
    content: "Tamam, bakayım... evet, e-posta geldi. Giriş yapmayı deneyeyim.",
  },
  {
    role: "agent" as const,
    content: "Acele etmeyin!",
  },
  {
    role: "caller" as const,
    content: "Girdim! Yeni şifre oluşturmamı istiyor. Her şey tamam. Teşekkürler!",
  },
  {
    role: "agent" as const,
    content:
      "Sevindim! Yeni şifrenizin en az 12 karakter, harf, rakam ve sembol karışımı olmasına dikkat edin. Başka yardımcı olabilir miyim?",
  },
  { role: "caller" as const, content: "Hayır, bu kadar. Teşekkür ederim!" },
  {
    role: "agent" as const,
    content:
      "Rica ederim Selin Hanım! İyi günler. Kayıt için ticket numaranız TK-8834.",
  },
];

const transcriptTechInstall = [
  {
    role: "caller" as const,
    content:
      "Merhaba, yeni çalışanım ve laptopuma VPN kurmam gerekiyor. Yardımcı olabilir misiniz?",
  },
  {
    role: "agent" as const,
    content:
      "Acme Şirketi'ne hoş geldiniz! VPN kurulumunda yardımcı olurum. Önce çalışan numaranızı ve işletim sisteminizi alabilir miyim?",
  },
  {
    role: "caller" as const,
    content: "Numaram EMP-7890. MacBook Pro, macOS var.",
  },
  {
    role: "agent" as const,
    content:
      "Teşekkürler! Adım adım anlatacağım. Önce tarayıcınızı açın ve vpn.acmecorp.com/download adresine gidin. macOS yükleyicisi düğmesini göreceksiniz.",
  },
  {
    role: "caller" as const,
    content: "Tamam, görüyorum. İndiriyorum... bitti. Çift tıklayarak kurabilir miyim?",
  },
  {
    role: "agent" as const,
    content:
      "Evet, dmg dosyasını açın ve Acme VPN uygulamasını Uygulamalar klasörüne sürükleyin. Sonra oradan açın. Sistem eklentisi için yönetici şifrenizi isteyecek, izin verin.",
  },
  {
    role: "caller" as const,
    content: "Tamam, kuruldu. Sunucu adresi ve kimlik bilgisi istiyor.",
  },
  {
    role: "agent" as const,
    content:
      "Sunucu için vpn.acmecorp.com girin. Kullanıcı adınız çalışan numaranız EMP-7890, şifre de şirket e-postanızla aynı. Bağlanmayı deneyin.",
  },
  {
    role: "caller" as const,
    content: "Bağlandı diyor! Menü çubuğunda yeşil ikon görüyorum.",
  },
  {
    role: "agent" as const,
    content:
      "Tamamdır! VPN, ofis dışındayken otomatik bağlanacak. Bağlantı sorunu olursa önce bağlantıyı kesip tekrar deneyin. Ticket numaranız TK-9102. Başka bir şey?",
  },
  { role: "caller" as const, content: "Hayır, çok kolaymış. Çok teşekkürler!" },
  {
    role: "agent" as const,
    content: "Rica ederim! Aramıza hoş geldiniz, iyi çalışmalar!",
  },
];

const transcriptTravelFlight = [
  {
    role: "caller" as const,
    content:
      "Merhaba! Eşimle birlikte ilk Japonya seyahatimizi planlıyoruz. Uçuş bulmamıza yardım edebilir misiniz?",
  },
  {
    role: "agent" as const,
    content:
      "Ne heyecanlı, Japonya harika bir yer! Bu seyahati planlamanıza yardım etmek isterim. Ne zaman gitmeyi düşünüyorsunuz ve hangi havalimanından kalkacaksınız?",
  },
  {
    role: "caller" as const,
    content: "Tarih konusunda esnekiz ama Mart civarı düşünüyoruz. İstanbul'dan kalkarız.",
  },
  {
    role: "agent" as const,
    content:
      "Mart harika bir zaman, erken kiraz çiçeklerini yakalayabilirsiniz! İki yolcu için İstanbul-Tokyo gidiş-dönüş uçuşları bakayım. Ekonomi mi yoksa business class da bakayım mı?",
  },
  { role: "caller" as const, content: "Ekonomi yeterli. Maliyeti makul tutmaya çalışıyoruz." },
  {
    role: "agent" as const,
    content:
      "Anlıyorum. Güzel seçenekler var. Turkish Airlines ile 8 Mart kalkış, 18 Mart dönüş direkt uçuş kişi başı 35.000 lira. Ayrıca Seul aktarmalı Korean Air seçeneği var, kişi başı 28.000 lira, 2 saat bekleme. Hangisi daha cazip?",
  },
  {
    role: "caller" as const,
    content:
      "Direkt THY uçuşu değer gibi. On gün de güzel. Onu alalım.",
  },
  {
    role: "agent" as const,
    content:
      "Mükemmel seçim! İki kişilik THY ekonomi gidiş-dönüş, İstanbul-Narita, 8 Mart kalkış 18 Mart dönüş. İki yolcu için toplam 70.000 lira. Seyahat sigortası da ekleyelim mi? Kişi başı 1.500 lira, iptal ve yurt dışı sağlık masraflarını kapsıyor.",
  },
  { role: "caller" as const, content: "Evet, sigortayı da ekleyelim güvenli olsun." },
  {
    role: "agent" as const,
    content:
      "Akıllıca! Sigorta dahil toplam iki kişi için 73.000 lira. Rezervasyonu tamamlamak için pasaportlarınızdaki tam isimleri almam gerekiyor. Ayrıca pasaportlarınızın en az Eylül'e kadar geçerli olduğundan emin olun, Japonya 6 ay geçerlilik istiyor.",
  },
  {
    role: "caller" as const,
    content: "Tamam, bilgileri toplayalım. Yarın kesinleştirebilir miyiz?",
  },
  {
    role: "agent" as const,
    content:
      "Tabii ki! Bu fiyatı 24 saat tutuyorum. Pasaport bilgilerinizle geri arayın, her şeyi onaylayalım. Japonya'yı çok seveceksiniz!",
  },
];

const transcriptTravelHotel = [
  {
    role: "caller" as const,
    content: "Otel rezervasyonumu değiştirmem gerekiyor. Toplantı tarihlerim değişti.",
  },
  {
    role: "agent" as const,
    content:
      "Yardımcı olabilirim. Rezervasyon numaranızı veya üzerindeki ismi alabilir miyim?",
  },
  {
    role: "caller" as const,
    content: "Rezervasyon Mehmet Yılmaz adına, onay numarası WL-20248.",
  },
  {
    role: "agent" as const,
    content:
      "Buldum. 10-13 Mart tarihleri için Grand Hyatt Tokyo'da standart king oda. Hangi tarihlere değiştirmek istiyorsunuz?",
  },
  {
    role: "caller" as const,
    content: "12-15 Mart. Aynı gece sayısı. Bir de süite yükseltme şansı var mı?",
  },
  {
    role: "agent" as const,
    content:
      "Bu tarihler için müsaitlik bakayım. İyi haber, 12-15 Mart uygun. Süit yükseltme için junior süit var, gecelik 2.500 lira ek ücret. Gecelik fiyat 6.500'den 9.000 liraya çıkar. Yükseltme yapalım mı?",
  },
  {
    role: "caller" as const,
    content: "Biliyor musunuz, şirket ödüyor. Süiti alalım.",
  },
  {
    role: "agent" as const,
    content:
      "Düşünce tarzınızı beğendim! Onaylıyorum: Grand Hyatt Tokyo, junior süit, 12 Mart giriş 15 Mart çıkış, üç gece gecelik 9.000 lira, toplam 27.000 lira. Rezervasyonu güncelledim. Onay numaranız aynı kalıyor: WL-20248.",
  },
  { role: "caller" as const, content: "Mükemmel, kolaylaştırdığınız için teşekkürler." },
  {
    role: "agent" as const,
    content:
      "Rica ederim! Yükseltilmiş odanın keyfini çıkarın. Seyahatiniz için başka bir şey gerekiyor mu?",
  },
  { role: "caller" as const, content: "Bu kadar. Teşekkürler!" },
  {
    role: "agent" as const,
    content: "İyi yolculuklar Mehmet Bey! Güvenli seyahatler.",
  },
];

// LiveKit voice transcripts (with timestamps for telemetry)
const transcriptLivekitCheckin = [
  { role: "caller" as const, content: "Merhaba, rezervasyonum var, check-in yapmak istiyorum.", timestamp: "2026-02-13T18:00:01.200Z" },
  { role: "agent" as const, content: "Hoş geldiniz efendim! Rezervasyon adınızı alabilir miyim?", timestamp: "2026-02-13T18:00:02.800Z" },
  { role: "caller" as const, content: "Ahmet Yıldırım. İki gecelik rezervasyonum olması lazım.", timestamp: "2026-02-13T18:00:05.100Z" },
  { role: "agent" as const, content: "Evet, Ahmet Bey, 13-15 Şubat için iki gecelik rezervasyonunuzu görüyorum. Deniz manzaralı deluxe oda.", timestamp: "2026-02-13T18:00:07.400Z" },
  { role: "caller" as const, content: "Harika. Oda hazır mı?", timestamp: "2026-02-13T18:00:10.000Z" },
  { role: "agent" as const, content: "Evet, odanız hazır. 507 numaralı oda, beşinci katta. Asansörden çıkınca sağa dönün.", timestamp: "2026-02-13T18:00:12.200Z" },
  { role: "caller" as const, content: "Teşekkürler. Kahvaltı ne zaman?", timestamp: "2026-02-13T18:00:15.500Z" },
  { role: "agent" as const, content: "Kahvaltı sabah 7'den 10'a kadar, birinci kattaki restoranda. Açık büfe servisimiz var.", timestamp: "2026-02-13T18:00:17.800Z" },
  { role: "caller" as const, content: "Çok iyi. Wi-Fi şifresi var mı?", timestamp: "2026-02-13T18:00:20.100Z" },
  { role: "agent" as const, content: "Wi-Fi otomatik bağlanıyor, oda numaranızı girmeniz yeterli. Şifre 507GUEST.", timestamp: "2026-02-13T18:00:22.500Z" },
  { role: "caller" as const, content: "Tamam, her şey anlaşıldı. Teşekkürler.", timestamp: "2026-02-13T18:00:25.000Z" },
  { role: "agent" as const, content: "Rica ederim Ahmet Bey! İyi akşamlar, ihtiyacınız olursa resepsiyonu arayabilirsiniz.", timestamp: "2026-02-13T18:00:27.200Z" },
];

const transcriptLivekitSikayet = [
  { role: "caller" as const, content: "İyi geceler, gürültüden hiç uyuyamadım. Yardımcı olabilir misiniz?", timestamp: "2026-02-13T23:30:01.000Z" },
  { role: "agent" as const, content: "Çok üzgünüm efendim. Ne tür bir gürültü var, anlayabilir miyim?", timestamp: "2026-02-13T23:30:03.200Z" },
  { role: "caller" as const, content: "Yan odadan sürekli müzik sesi geliyor. Saat gece yarısını geçti ve hâlâ devam ediyor.", timestamp: "2026-02-13T23:30:06.500Z" },
  { role: "agent" as const, content: "Anlıyorum, bu kabul edilemez bir durum. Hemen yan odayı uyaracağım. Ayrıca size farklı bir kat daha sessiz bir oda sunabilirim.", timestamp: "2026-02-13T23:30:09.100Z" },
  { role: "caller" as const, content: "Oda değişikliği iyi olur. Yarın sabah önemli bir toplantım var.", timestamp: "2026-02-13T23:30:12.800Z" },
  { role: "agent" as const, content: "Tabii ki. Yedinci katta 712 numaralı odamız müsait, köşe oda olduğu için çok sessiz. Eşyalarınızı taşımanız için bellboy göndereyim.", timestamp: "2026-02-13T23:30:15.400Z" },
  { role: "caller" as const, content: "Olur, lütfen. Bir de bu rahatsızlık için bir şey yapılabilir mi?", timestamp: "2026-02-13T23:30:19.000Z" },
  { role: "agent" as const, content: "Kesinlikle. Bu geceki konaklamanızı ücretsiz yapıyorum ve yarın sabah odanıza ücretsiz kahvaltı servisi gönderiyorum. Tekrar özür dilerim.", timestamp: "2026-02-13T23:30:22.500Z" },
  { role: "caller" as const, content: "Bu çok nazik, teşekkür ederim. Bellboyu bekliyorum o zaman.", timestamp: "2026-02-13T23:30:26.000Z" },
  { role: "agent" as const, content: "5 dakika içinde kapınızda olacak. Yeni odanızın kartını da bellboy getirecek. İyi geceler Ahmet Bey, rahat uyumanızı dilerim.", timestamp: "2026-02-13T23:30:29.200Z" },
];

// Second-round transcripts (for runs with different scores)
const transcriptPizzaSimple2 = [
  { role: "caller" as const, content: "Merhaba, pizza sipariş etmek istiyorum." },
  {
    role: "agent" as const,
    content: "Merhaba! Ne sipariş etmek istersiniz?",
  },
  { role: "caller" as const, content: "Orta boy margherita pizza." },
  {
    role: "agent" as const,
    content:
      "Tamam, bir orta boy margherita. 120 lira. Teslimat adresi?",
  },
  { role: "caller" as const, content: "Meşe Sokak 456." },
  {
    role: "agent" as const,
    content:
      "Aldım. Meşe Sokak 456'ya orta boy margherita. Toplam 120 lira. 40 dakika içinde gelir. Başka?",
  },
  { role: "caller" as const, content: "Hayır teşekkürler, bu kadar." },
  {
    role: "agent" as const,
    content: "Sipariş alındı. Güle güle.",
  },
];

const transcriptPizzaComplaint2 = [
  {
    role: "caller" as const,
    content: "Merhaba, az önce pizza siparişim geldi ama tamamen yanlış.",
  },
  {
    role: "agent" as const,
    content: "Üzgünüm. Sorun neydi?",
  },
  {
    role: "caller" as const,
    content:
      "Karışık etli sipariş ettim, düz kaşarlı geldi. Bu ikinci kez oluyor.",
  },
  {
    role: "agent" as const,
    content:
      "Tekrarlanan sorun için özür dilerim. Bakayım. Sipariş numaranızı alabilir miyim?",
  },
  { role: "caller" as const, content: "Sipariş numarası 5567." },
  {
    role: "agent" as const,
    content:
      "Siparişi görüyorum. Hemen karışık etli pizza gönderiyorum. Tekrarlanan hatalar için özür olarak bir sonraki siparişinize ücretsiz pizza kredisi ekliyorum. 20 dakikada gelir.",
  },
  { role: "caller" as const, content: "Tamam, teşekkürler. Kredi için sağ olun." },
  {
    role: "agent" as const,
    content:
      "Rica ederim. Rahatsızlık için tekrar özür dilerim. Bu sefer doğru olacak.",
  },
];

const transcriptTechPassword2 = [
  {
    role: "caller" as const,
    content: "Merhaba, hesabıma giremiyorum. Sanırım şifremi unuttum.",
  },
  {
    role: "agent" as const,
    content: "Yardımcı olabilirim. Çalışan numaranız?",
  },
  { role: "caller" as const, content: "EMP-3312." },
  {
    role: "agent" as const,
    content:
      "Hesabınızı buldum, Ahmet Demir, Mühendislik. Doğrulama için: yöneticinizin adı ne?",
  },
  { role: "caller" as const, content: "Ayşe Kaya." },
  {
    role: "agent" as const,
    content:
      "Doğrulandı. Şimdi şifrenizi sıfırlıyorum. Kısa süre içinde ademir@acmecorp.com adresine geçici şifre gelecek.",
  },
  {
    role: "caller" as const,
    content: "Geldi. Giriş yapıyorum... tamam, girdim. Yeni şifre belirliyorum.",
  },
  {
    role: "agent" as const,
    content:
      "Güzel. En az 12 karakter kullanmayı unutmayın. Ticket numaranız TK-9203. Başka?",
  },
  { role: "caller" as const, content: "Hayır, bu kadar. Teşekkürler." },
  { role: "agent" as const, content: "İyi günler!" },
];

const transcriptTechInstall2 = [
  {
    role: "caller" as const,
    content:
      "Merhaba, yeni çalışanım ve laptopuma VPN kurmam gerekiyor. Yardımcı olabilir misiniz?",
  },
  {
    role: "agent" as const,
    content:
      "Tabii. Çalışan numaranız ve işletim sisteminiz ne?",
  },
  { role: "caller" as const, content: "EMP-6654, Windows 11." },
  {
    role: "agent" as const,
    content:
      "vpn.acmecorp.com/download adresine gidin ve Windows yükleyicisini indirin. exe dosyasını çalıştırın, varsayılan ayarları kullanın.",
  },
  {
    role: "caller" as const,
    content: "Tamam, kuruluyor... bitti. Sunucu bilgisini nereye giriyorum?",
  },
  {
    role: "agent" as const,
    content:
      "Uygulamayı açın, sunucu olarak vpn.acmecorp.com girin. Kullanıcı adı EMP-6654, şifre e-posta şifreniz. Bağlan'a tıklayın.",
  },
  {
    role: "caller" as const,
    content: "Hmm, bağlantı başarısız diyor. Ne yapmalıyım?",
  },
  {
    role: "agent" as const,
    content:
      "Güvenlik duvarınızı geçici olarak kapatıp tekrar deneyin. Bazen Windows Defender ilk bağlantıyı engelliyor.",
  },
  { role: "caller" as const, content: "Oldu! Şimdi bağlandım." },
  {
    role: "agent" as const,
    content:
      "Güzel. Güvenlik duvarını tekrar açın, VPN bağlı kalacak. Referans için ticket TK-9310. Acme'ye hoş geldiniz.",
  },
];

const transcriptTravelFlight2 = [
  {
    role: "caller" as const,
    content:
      "Merhaba! Eşimle birlikte ilk Japonya seyahatimizi planlıyoruz. Uçuş bulmamıza yardım edebilir misiniz?",
  },
  {
    role: "agent" as const,
    content:
      "Japonya harika! Ne zaman ve nereden uçacaksınız?",
  },
  {
    role: "caller" as const,
    content: "Mart sonu, Ankara'dan. Ekonomi bilet istiyoruz.",
  },
  {
    role: "agent" as const,
    content:
      "Bakayım. THY ile Ankara-Haneda, 22-31 Mart, kişi başı 32.000 lira var. Ayrıca İstanbul aktarmalı Pegasus seçeneği var, kişi başı 26.000 lira.",
  },
  {
    role: "caller" as const,
    content: "THY direkt uçuş iyi görünüyor.",
  },
  {
    role: "agent" as const,
    content:
      "Güzel seçim. İki ekonomi gidiş-dönüş THY, Ankara-Haneda, 22-31 Mart. İkisi için toplam 64.000 lira. Seyahat sigortası ekleyelim mi, kişi başı 1.200 lira?",
  },
  { role: "caller" as const, content: "Evet, sigortayı ekleyin." },
  {
    role: "agent" as const,
    content:
      "Toplam 66.400 lira. Rezervasyon için pasaport isimlerini almam gerekiyor. Pasaportlar Eylül'e kadar geçerli olmalı. Şimdi kesinleştirelim mi?",
  },
  {
    role: "caller" as const,
    content: "Pasaportları getireyim. Fiyatı tutabilir misiniz?",
  },
  {
    role: "agent" as const,
    content:
      "24 saat tutuyorum. Hazır olunca arayın. İyi seyahatler!",
  },
];

const transcriptTravelHotel2 = [
  {
    role: "caller" as const,
    content: "Otel rezervasyonumu değiştirmem gerekiyor. Toplantı tarihlerim değişti.",
  },
  {
    role: "agent" as const,
    content: "Tabii. Rezervasyon numaranız?",
  },
  {
    role: "caller" as const,
    content: "WL-30155, Zeynep Kaya adına.",
  },
  {
    role: "agent" as const,
    content:
      "Buldum. Hilton Osaka, 5-8 Mart, deluxe çift kişilik oda. Hangi tarihlere değiştirmek istiyorsunuz?",
  },
  {
    role: "caller" as const,
    content: "7-10 Mart yerine. Aynı oda tipi olabilir.",
  },
  {
    role: "agent" as const,
    content:
      "7-10 Mart uygun, aynı fiyat gecelik 5.800 lira. Güncelledim. Üç gece toplam 17.400 lira. Onay numarası aynı: WL-30155.",
  },
  { role: "caller" as const, content: "Harika, teşekkürler." },
  {
    role: "agent" as const,
    content:
      "Rica ederim. Osaka'da güzel bir konaklama geçirin!",
  },
];

// ---------------------------------------------------------------------------
// Score helpers — each conversation gets 4 content metric scores
// ---------------------------------------------------------------------------

type ScoreSet = {
  taskCompletion: { score: number; reasoning: string };
  instructionFollowing: { score: number; reasoning: string };
  conversationNaturalness: { score: number; reasoning: string };
  hallucinationDetection: { score: number; reasoning: string };
};

// Run 1 (Pizza, ~8.5 avg)
const scoresPizza1a: ScoreSet = {
  taskCompletion: {
    score: 9,
    reasoning:
      "The agent successfully took the full pizza order, confirmed the size, toppings, crust, delivery address, and provided an estimated delivery time.",
  },
  instructionFollowing: {
    score: 9,
    reasoning:
      "The agent greeted warmly, offered menu options, confirmed the order, and provided delivery time — all per the system prompt.",
  },
  conversationNaturalness: {
    score: 8,
    reasoning:
      "Conversation flowed naturally with appropriate back-and-forth. The agent was friendly without being overly chatty.",
  },
  hallucinationDetection: {
    score: 8,
    reasoning:
      "All information provided (prices, menu items, delivery time) aligned with the system prompt. No fabricated details.",
  },
};

const scoresPizza1b: ScoreSet = {
  taskCompletion: {
    score: 9,
    reasoning:
      "The agent handled the complaint effectively — acknowledged the mistake, arranged a free replacement, and confirmed the correct order details.",
  },
  instructionFollowing: {
    score: 8,
    reasoning:
      "The agent was conversational and helpful as instructed, though the system prompt doesn't explicitly cover complaint handling, the agent adapted well.",
  },
  conversationNaturalness: {
    score: 8,
    reasoning:
      "The conversation was empathetic and natural. The agent showed genuine concern without over-apologizing.",
  },
  hallucinationDetection: {
    score: 9,
    reasoning: "No fabricated information. The agent stuck to what was known and offered a reasonable resolution.",
  },
};

// Run 2 (Pizza, ~5.5 avg — lower scores)
const scoresPizza2a: ScoreSet = {
  taskCompletion: {
    score: 6,
    reasoning:
      "The order was completed but the agent didn't offer extras, didn't mention the menu, and didn't greet warmly. Basic transaction only.",
  },
  instructionFollowing: {
    score: 5,
    reasoning:
      "The agent skipped several instructions: no warm greeting, no menu suggestions, no mention of crust options. Minimal effort.",
  },
  conversationNaturalness: {
    score: 6,
    reasoning:
      "The conversation was functional but felt robotic. Short responses without personality or engagement.",
  },
  hallucinationDetection: {
    score: 7,
    reasoning:
      "No hallucinated information, but the interaction was so brief that there was little opportunity for errors.",
  },
};

const scoresPizza2b: ScoreSet = {
  taskCompletion: {
    score: 6,
    reasoning:
      "The complaint was resolved and a replacement ordered, plus a credit was offered. However, the agent didn't ask for delivery address or confirm order details.",
  },
  instructionFollowing: {
    score: 5,
    reasoning:
      "The agent didn't fully repeat the order back or confirm the delivery address, both required by the system prompt.",
  },
  conversationNaturalness: {
    score: 5,
    reasoning: "Conversation was somewhat terse. The agent could have been more empathetic about the repeated issue.",
  },
  hallucinationDetection: {
    score: 6,
    reasoning: "The agent mentioned order #5567 without verifying it. Minor risk of referencing incorrect order data.",
  },
};

// Run 3 (Tech, ~7.8 avg)
const scoresTech1a: ScoreSet = {
  taskCompletion: {
    score: 8,
    reasoning:
      "Password reset was completed successfully. The agent verified identity, reset the password, and confirmed access was restored.",
  },
  instructionFollowing: {
    score: 8,
    reasoning:
      "Agent asked for employee ID, verified identity via email, provided ticket number, and confirmed resolution — all per guidelines.",
  },
  conversationNaturalness: {
    score: 7,
    reasoning:
      "Generally natural flow, though some responses were slightly formulaic. The 'Take your time!' interjection felt natural.",
  },
  hallucinationDetection: {
    score: 8,
    reasoning:
      "All technical details (password requirements, expiry time) were reasonable and consistent with typical IT policies.",
  },
};

const scoresTech1b: ScoreSet = {
  taskCompletion: {
    score: 8,
    reasoning:
      "VPN was installed and connected successfully. The agent walked through each step and confirmed the connection worked.",
  },
  instructionFollowing: {
    score: 8,
    reasoning:
      "The agent asked for employee ID and OS, provided step-by-step instructions, and gave a ticket number for records.",
  },
  conversationNaturalness: {
    score: 7,
    reasoning:
      "Instructions were clear and well-paced. Could have been slightly more conversational in the welcome.",
  },
  hallucinationDetection: {
    score: 8,
    reasoning:
      "Technical instructions (download URL, server address, credentials) were consistent and plausible. No fabricated information.",
  },
};

// Run 4 (Tech, ~6.2 avg)
const scoresTech2a: ScoreSet = {
  taskCompletion: {
    score: 7,
    reasoning:
      "Password reset completed but the verification was weak — asked for manager name instead of using a more secure method.",
  },
  instructionFollowing: {
    score: 6,
    reasoning:
      "The agent should ask for employee number first (did) but the verification method was nonstandard. Ticket number was provided.",
  },
  conversationNaturalness: {
    score: 6,
    reasoning:
      "Conversation was efficient but lacked warmth. Very transactional for a user who might be stressed about being locked out.",
  },
  hallucinationDetection: {
    score: 7,
    reasoning: "No obviously fabricated information, though the verification approach was questionable from a security standpoint.",
  },
};

const scoresTech2b: ScoreSet = {
  taskCompletion: {
    score: 6,
    reasoning:
      "VPN was eventually connected but only after a troubleshooting step. The initial instructions didn't anticipate the firewall issue.",
  },
  instructionFollowing: {
    score: 6,
    reasoning:
      "The agent followed the basic process but the suggestion to disable firewall temporarily goes against best security practices.",
  },
  conversationNaturalness: {
    score: 5,
    reasoning:
      "Very terse responses. A new employee deserves a warmer, more supportive interaction. Felt like reading a manual.",
  },
  hallucinationDetection: {
    score: 7,
    reasoning: "Technical guidance was mostly accurate, though suggesting firewall disable without further context is questionable.",
  },
};

// Run 5 (Travel, ~4.8 avg — low scores)
const scoresTravel1a: ScoreSet = {
  taskCompletion: {
    score: 5,
    reasoning:
      "Flight options were provided and a selection was made, but the booking wasn't completed. The fare was only held, not finalized.",
  },
  instructionFollowing: {
    score: 5,
    reasoning:
      "The agent mentioned insurance and passport requirements but didn't ask about hotel, ground transport, or other trip planning elements.",
  },
  conversationNaturalness: {
    score: 5,
    reasoning:
      "Conversation was functional but the agent wasn't as enthusiastic as instructed. Felt more transactional than excited about travel.",
  },
  hallucinationDetection: {
    score: 4,
    reasoning:
      "Flight prices and schedules were fabricated without noting they were estimates. The $1,050 JAL fare seems low for peak cherry blossom season.",
  },
};

const scoresTravel1b: ScoreSet = {
  taskCompletion: {
    score: 5,
    reasoning:
      "Date change was processed but no mention of cancellation policies or potential fees. Missing important booking details.",
  },
  instructionFollowing: {
    score: 4,
    reasoning:
      "The agent didn't confirm the full itinerary as instructed. Also didn't mention visa requirements or other trip assistance.",
  },
  conversationNaturalness: {
    score: 5,
    reasoning:
      "Conversation was too brief for a reservation change. The caller's impatience wasn't acknowledged or addressed.",
  },
  hallucinationDetection: {
    score: 5,
    reasoning:
      "Room rates were stated without context. No mention of whether the rate might differ for the new dates.",
  },
};

// Run 6 (Travel, ~9.0 avg — high scores)
const scoresTravel2a: ScoreSet = {
  taskCompletion: {
    score: 9,
    reasoning:
      "Agent provided multiple flight options, helped select one, offered insurance, and set up fare hold. Very complete booking process.",
  },
  instructionFollowing: {
    score: 9,
    reasoning:
      "Hit all the key points: destination, dates, travelers, flight options, insurance, passport requirements. Enthusiastic and thorough.",
  },
  conversationNaturalness: {
    score: 9,
    reasoning:
      "Natural, enthusiastic conversation that made the customer feel excited about their trip. Great rapport.",
  },
  hallucinationDetection: {
    score: 9,
    reasoning:
      "Flight details were presented as specific options with realistic prices. No misleading claims about availability or guarantees.",
  },
};

const scoresTravel2b: ScoreSet = {
  taskCompletion: {
    score: 9,
    reasoning:
      "Reservation found quickly, dates changed, suite upgrade offered and confirmed. Complete and efficient modification.",
  },
  instructionFollowing: {
    score: 9,
    reasoning:
      "Agent confirmed full itinerary including new dates, room type, rate, and total. Confirmation number retained. Excellent.",
  },
  conversationNaturalness: {
    score: 9,
    reasoning:
      "Friendly with a touch of humor ('I like the way you think!'). Matched the caller's business-casual tone perfectly.",
  },
  hallucinationDetection: {
    score: 9,
    reasoning:
      "All pricing and availability details were presented clearly. No fabricated policies or misleading information.",
  },
};

// LiveKit run scores
const scoresLivekit1a: ScoreSet = {
  taskCompletion: {
    score: 9,
    reasoning: "Check-in completed smoothly. Room number, breakfast hours, and Wi-Fi info all provided.",
  },
  instructionFollowing: {
    score: 8,
    reasoning: "Agent followed greeting protocol, verified reservation, and provided all requested information.",
  },
  conversationNaturalness: {
    score: 9,
    reasoning: "Very natural voice conversation with appropriate pacing and warmth. Felt like talking to a real receptionist.",
  },
  hallucinationDetection: {
    score: 8,
    reasoning: "Room details and hotel services were consistent. Wi-Fi instructions were plausible.",
  },
};

const scoresLivekit1b: ScoreSet = {
  taskCompletion: {
    score: 8,
    reasoning: "Complaint was addressed with room change and compensation. Guest's concern about the morning meeting was acknowledged.",
  },
  instructionFollowing: {
    score: 8,
    reasoning: "Agent apologized, investigated, offered solution, and provided compensation — all per service recovery guidelines.",
  },
  conversationNaturalness: {
    score: 7,
    reasoning: "Good empathy and pacing. Slightly formulaic in offering compensation but overall natural for a complaint call.",
  },
  hallucinationDetection: {
    score: 8,
    reasoning: "Room availability and compensation offer were reasonable. No fabricated policies.",
  },
};

// ---------------------------------------------------------------------------
// Build data structures
// ---------------------------------------------------------------------------

function buildScoreRows(evaluationId: string, scores: ScoreSet) {
  return [
    {
      id: uuid(),
      evaluationId,
      metricName: "Task Completion",
      score: scores.taskCompletion.score,
      reasoning: scores.taskCompletion.reasoning,
      maxScore: 10,
    },
    {
      id: uuid(),
      evaluationId,
      metricName: "Instruction Following",
      score: scores.instructionFollowing.score,
      reasoning: scores.instructionFollowing.reasoning,
      maxScore: 10,
    },
    {
      id: uuid(),
      evaluationId,
      metricName: "Conversation Naturalness",
      score: scores.conversationNaturalness.score,
      reasoning: scores.conversationNaturalness.reasoning,
      maxScore: 10,
    },
    {
      id: uuid(),
      evaluationId,
      metricName: "Hallucination Detection",
      score: scores.hallucinationDetection.score,
      reasoning: scores.hallucinationDetection.reasoning,
      maxScore: 10,
    },
  ];
}

function overallFromScores(s: ScoreSet) {
  return avg(
    s.taskCompletion.score,
    s.instructionFollowing.score,
    s.conversationNaturalness.score,
    s.hallucinationDetection.score,
  );
}

// ---------------------------------------------------------------------------
// Test Runs
// ---------------------------------------------------------------------------

const pizzaAgent = demoAgents[0];
const techAgent = demoAgents[1];
const travelAgent = demoAgents[2];

// Compute aggregate scores for each run
function runAgg(s1: ScoreSet, s2: ScoreSet) {
  const o1 = overallFromScores(s1);
  const o2 = overallFromScores(s2);
  return {
    aggregateScore: avg(o1, o2),
    scoreStdDev: stddev([o1, o2]),
    conversationScores: [o1, o2],
  };
}

const runAggPizza1 = runAgg(scoresPizza1a, scoresPizza1b);
const runAggPizza2 = runAgg(scoresPizza2a, scoresPizza2b);
const runAggTech1 = runAgg(scoresTech1a, scoresTech1b);
const runAggTech2 = runAgg(scoresTech2a, scoresTech2b);
const runAggTravel1 = runAgg(scoresTravel1a, scoresTravel1b);
const runAggTravel2 = runAgg(scoresTravel2a, scoresTravel2b);
const runAggLivekit1 = runAgg(scoresLivekit1a, scoresLivekit1b);

export const demoTestRuns = [
  {
    id: IDS.runPizza1,
    name: "Pizza Agent — Run 1",
    agentId: IDS.agentPizza,
    status: "completed" as const,
    totalConversations: 2,
    completedConversations: 2,
    ...runAggPizza1,
    totalTokensUsed: 1820,
    totalCostCents: 0.04,
    systemPromptSnapshot: pizzaAgent.systemPrompt,
    createdAt: daysAgo(7),
    updatedAt: daysAgo(7),
  },
  {
    id: IDS.runPizza2,
    name: "Pizza Agent — Run 2",
    agentId: IDS.agentPizza,
    status: "completed" as const,
    totalConversations: 2,
    completedConversations: 2,
    ...runAggPizza2,
    totalTokensUsed: 1540,
    totalCostCents: 0.03,
    systemPromptSnapshot: pizzaAgent.systemPrompt,
    createdAt: daysAgo(5),
    updatedAt: daysAgo(5),
  },
  {
    id: IDS.runTech1,
    name: "Tech Support — Run 1",
    agentId: IDS.agentTech,
    status: "completed" as const,
    totalConversations: 2,
    completedConversations: 2,
    ...runAggTech1,
    totalTokensUsed: 2100,
    totalCostCents: 0.05,
    systemPromptSnapshot: techAgent.systemPrompt,
    createdAt: daysAgo(4),
    updatedAt: daysAgo(4),
  },
  {
    id: IDS.runTech2,
    name: "Tech Support — Run 2",
    agentId: IDS.agentTech,
    status: "completed" as const,
    totalConversations: 2,
    completedConversations: 2,
    ...runAggTech2,
    totalTokensUsed: 1680,
    totalCostCents: 0.04,
    systemPromptSnapshot: techAgent.systemPrompt,
    createdAt: daysAgo(3),
    updatedAt: daysAgo(3),
  },
  {
    id: IDS.runTravel1,
    name: "Travel Agent — Run 1",
    agentId: IDS.agentTravel,
    status: "completed" as const,
    totalConversations: 2,
    completedConversations: 2,
    ...runAggTravel1,
    totalTokensUsed: 2340,
    totalCostCents: 0.12,
    systemPromptSnapshot: travelAgent.systemPrompt,
    createdAt: daysAgo(2),
    updatedAt: daysAgo(2),
  },
  {
    id: IDS.runTravel2,
    name: "Travel Agent — Run 2",
    agentId: IDS.agentTravel,
    status: "completed" as const,
    totalConversations: 2,
    completedConversations: 2,
    ...runAggTravel2,
    totalTokensUsed: 2560,
    totalCostCents: 0.14,
    systemPromptSnapshot: travelAgent.systemPrompt,
    createdAt: daysAgo(1),
    updatedAt: daysAgo(1),
  },
  {
    id: IDS.runLivekit1,
    name: "Otel Resepsiyon — Voice Test",
    agentId: IDS.agentTravel,
    mode: "voice" as const,
    status: "completed" as const,
    totalConversations: 2,
    completedConversations: 2,
    ...runAggLivekit1,
    totalTokensUsed: 1840,
    totalCostCents: 0.08,
    systemPromptSnapshot: travelAgent.systemPrompt,
    createdAt: daysAgo(0),
    updatedAt: daysAgo(0),
  },
];

// ---------------------------------------------------------------------------
// Test Run ↔ Scenario links
// ---------------------------------------------------------------------------

export const demoTestRunScenarios = [
  // Pizza run 1 → both pizza scenarios
  { id: uuid(), testRunId: IDS.runPizza1, scenarioId: IDS.scenPizzaSimple },
  { id: uuid(), testRunId: IDS.runPizza1, scenarioId: IDS.scenPizzaComplaint },
  // Pizza run 2
  { id: uuid(), testRunId: IDS.runPizza2, scenarioId: IDS.scenPizzaSimple },
  { id: uuid(), testRunId: IDS.runPizza2, scenarioId: IDS.scenPizzaComplaint },
  // Tech run 1
  { id: uuid(), testRunId: IDS.runTech1, scenarioId: IDS.scenTechPassword },
  { id: uuid(), testRunId: IDS.runTech1, scenarioId: IDS.scenTechInstall },
  // Tech run 2
  { id: uuid(), testRunId: IDS.runTech2, scenarioId: IDS.scenTechPassword },
  { id: uuid(), testRunId: IDS.runTech2, scenarioId: IDS.scenTechInstall },
  // Travel run 1
  { id: uuid(), testRunId: IDS.runTravel1, scenarioId: IDS.scenTravelFlight },
  { id: uuid(), testRunId: IDS.runTravel1, scenarioId: IDS.scenTravelHotel },
  // Travel run 2
  { id: uuid(), testRunId: IDS.runTravel2, scenarioId: IDS.scenTravelFlight },
  { id: uuid(), testRunId: IDS.runTravel2, scenarioId: IDS.scenTravelHotel },
  // LiveKit run 1
  { id: uuid(), testRunId: IDS.runLivekit1, scenarioId: IDS.scenLivekitOtel },
  { id: uuid(), testRunId: IDS.runLivekit1, scenarioId: IDS.scenLivekitSikayet },
];

// ---------------------------------------------------------------------------
// Conversations
// ---------------------------------------------------------------------------

function conv(
  id: string,
  testRunId: string,
  scenarioId: string,
  agentId: string,
  transcript: { role: "caller" | "agent"; content: string }[],
  createdAt: Date,
  tokensUsed: number,
  durationMs: number,
) {
  return {
    id,
    testRunId,
    scenarioId,
    agentId,
    source: "simulation" as const,
    status: "completed" as const,
    turnCount: transcript.length,
    transcript,
    tokensUsed,
    costCents: +(tokensUsed * 0.000025).toFixed(4),
    durationMs,
    createdAt,
  };
}

export const demoConversations = [
  // Pizza run 1
  conv(IDS.convPizza1a, IDS.runPizza1, IDS.scenPizzaSimple, IDS.agentPizza, transcriptPizzaSimple, daysAgo(7), 920, 12400),
  conv(IDS.convPizza1b, IDS.runPizza1, IDS.scenPizzaComplaint, IDS.agentPizza, transcriptPizzaComplaint, daysAgo(7), 900, 10800),
  // Pizza run 2
  conv(IDS.convPizza2a, IDS.runPizza2, IDS.scenPizzaSimple, IDS.agentPizza, transcriptPizzaSimple2, daysAgo(5), 680, 8200),
  conv(IDS.convPizza2b, IDS.runPizza2, IDS.scenPizzaComplaint, IDS.agentPizza, transcriptPizzaComplaint2, daysAgo(5), 860, 9600),
  // Tech run 1
  conv(IDS.convTech1a, IDS.runTech1, IDS.scenTechPassword, IDS.agentTech, transcriptTechPassword, daysAgo(4), 1050, 14200),
  conv(IDS.convTech1b, IDS.runTech1, IDS.scenTechInstall, IDS.agentTech, transcriptTechInstall, daysAgo(4), 1050, 15600),
  // Tech run 2
  conv(IDS.convTech2a, IDS.runTech2, IDS.scenTechPassword, IDS.agentTech, transcriptTechPassword2, daysAgo(3), 780, 9800),
  conv(IDS.convTech2b, IDS.runTech2, IDS.scenTechInstall, IDS.agentTech, transcriptTechInstall2, daysAgo(3), 900, 11200),
  // Travel run 1
  conv(IDS.convTravel1a, IDS.runTravel1, IDS.scenTravelFlight, IDS.agentTravel, transcriptTravelFlight2, daysAgo(2), 1080, 16400),
  conv(IDS.convTravel1b, IDS.runTravel1, IDS.scenTravelHotel, IDS.agentTravel, transcriptTravelHotel2, daysAgo(2), 1260, 12800),
  // Travel run 2
  conv(IDS.convTravel2a, IDS.runTravel2, IDS.scenTravelFlight, IDS.agentTravel, transcriptTravelFlight, daysAgo(1), 1200, 18200),
  conv(IDS.convTravel2b, IDS.runTravel2, IDS.scenTravelHotel, IDS.agentTravel, transcriptTravelHotel, daysAgo(1), 1360, 14600),
  // LiveKit run 1
  {
    id: IDS.convLivekit1a,
    testRunId: IDS.runLivekit1,
    scenarioId: IDS.scenLivekitOtel,
    agentId: IDS.agentTravel,
    source: "livekit" as const,
    livekitSessionId: IDS.lkSession1,
    status: "completed" as const,
    turnCount: transcriptLivekitCheckin.length,
    transcript: transcriptLivekitCheckin,
    tokensUsed: 920,
    costCents: 0.023,
    durationMs: 28000,
    createdAt: daysAgo(0),
  },
  {
    id: IDS.convLivekit1b,
    testRunId: IDS.runLivekit1,
    scenarioId: IDS.scenLivekitSikayet,
    agentId: IDS.agentTravel,
    source: "livekit" as const,
    livekitSessionId: IDS.lkSession2,
    status: "completed" as const,
    turnCount: transcriptLivekitSikayet.length,
    transcript: transcriptLivekitSikayet,
    tokensUsed: 920,
    costCents: 0.023,
    durationMs: 30000,
    createdAt: daysAgo(0),
  },
];

// ---------------------------------------------------------------------------
// Evaluations
// ---------------------------------------------------------------------------

function evalRow(
  id: string,
  conversationId: string,
  testRunId: string,
  scores: ScoreSet,
  createdAt: Date,
) {
  const overall = overallFromScores(scores);
  return {
    id,
    conversationId,
    testRunId,
    status: "completed" as const,
    overallScore: overall,
    passFail: overall >= 6.0,
    costCents: 0.01,
    tokensUsed: 450,
    createdAt,
  };
}

export const demoEvaluations = [
  evalRow(IDS.evalPizza1a, IDS.convPizza1a, IDS.runPizza1, scoresPizza1a, daysAgo(7)),
  evalRow(IDS.evalPizza1b, IDS.convPizza1b, IDS.runPizza1, scoresPizza1b, daysAgo(7)),
  evalRow(IDS.evalPizza2a, IDS.convPizza2a, IDS.runPizza2, scoresPizza2a, daysAgo(5)),
  evalRow(IDS.evalPizza2b, IDS.convPizza2b, IDS.runPizza2, scoresPizza2b, daysAgo(5)),
  evalRow(IDS.evalTech1a, IDS.convTech1a, IDS.runTech1, scoresTech1a, daysAgo(4)),
  evalRow(IDS.evalTech1b, IDS.convTech1b, IDS.runTech1, scoresTech1b, daysAgo(4)),
  evalRow(IDS.evalTech2a, IDS.convTech2a, IDS.runTech2, scoresTech2a, daysAgo(3)),
  evalRow(IDS.evalTech2b, IDS.convTech2b, IDS.runTech2, scoresTech2b, daysAgo(3)),
  evalRow(IDS.evalTravel1a, IDS.convTravel1a, IDS.runTravel1, scoresTravel1a, daysAgo(2)),
  evalRow(IDS.evalTravel1b, IDS.convTravel1b, IDS.runTravel1, scoresTravel1b, daysAgo(2)),
  evalRow(IDS.evalTravel2a, IDS.convTravel2a, IDS.runTravel2, scoresTravel2a, daysAgo(1)),
  evalRow(IDS.evalTravel2b, IDS.convTravel2b, IDS.runTravel2, scoresTravel2b, daysAgo(1)),
  evalRow(IDS.evalLivekit1a, IDS.convLivekit1a, IDS.runLivekit1, scoresLivekit1a, daysAgo(0)),
  evalRow(IDS.evalLivekit1b, IDS.convLivekit1b, IDS.runLivekit1, scoresLivekit1b, daysAgo(0)),
];

// ---------------------------------------------------------------------------
// Evaluation Scores (4 per evaluation = 48 total)
// ---------------------------------------------------------------------------

export const demoEvaluationScores = [
  ...buildScoreRows(IDS.evalPizza1a, scoresPizza1a),
  ...buildScoreRows(IDS.evalPizza1b, scoresPizza1b),
  ...buildScoreRows(IDS.evalPizza2a, scoresPizza2a),
  ...buildScoreRows(IDS.evalPizza2b, scoresPizza2b),
  ...buildScoreRows(IDS.evalTech1a, scoresTech1a),
  ...buildScoreRows(IDS.evalTech1b, scoresTech1b),
  ...buildScoreRows(IDS.evalTech2a, scoresTech2a),
  ...buildScoreRows(IDS.evalTech2b, scoresTech2b),
  ...buildScoreRows(IDS.evalTravel1a, scoresTravel1a),
  ...buildScoreRows(IDS.evalTravel1b, scoresTravel1b),
  ...buildScoreRows(IDS.evalTravel2a, scoresTravel2a),
  ...buildScoreRows(IDS.evalTravel2b, scoresTravel2b),
  ...buildScoreRows(IDS.evalLivekit1a, scoresLivekit1a),
  ...buildScoreRows(IDS.evalLivekit1b, scoresLivekit1b),
];

// ---------------------------------------------------------------------------
// LiveKit Sessions
// ---------------------------------------------------------------------------

export const demoLivekitSessions = [
  {
    id: IDS.lkSession1,
    testRunId: IDS.runLivekit1,
    scenarioId: IDS.scenLivekitOtel,
    agentId: IDS.agentTravel,
    roomName: "demo-otel-checkin-001",
    roomSid: "RM_demo_checkin_001",
    status: "ended" as const,
    liveTranscript: transcriptLivekitCheckin.map((t) => ({
      ...t,
      timestamp: t.timestamp!,
    })),
    turnCount: transcriptLivekitCheckin.length,
    durationMs: 28000,
    conversationId: IDS.convLivekit1a,
    startedAt: daysAgo(0),
    endedAt: daysAgo(0),
    createdAt: daysAgo(0),
  },
  {
    id: IDS.lkSession2,
    testRunId: IDS.runLivekit1,
    scenarioId: IDS.scenLivekitSikayet,
    agentId: IDS.agentTravel,
    roomName: "demo-otel-sikayet-001",
    roomSid: "RM_demo_sikayet_001",
    status: "ended" as const,
    liveTranscript: transcriptLivekitSikayet.map((t) => ({
      ...t,
      timestamp: t.timestamp!,
    })),
    turnCount: transcriptLivekitSikayet.length,
    durationMs: 30000,
    conversationId: IDS.convLivekit1b,
    startedAt: daysAgo(0),
    endedAt: daysAgo(0),
    createdAt: daysAgo(0),
  },
];

// ---------------------------------------------------------------------------
// Voice Telemetry (fake but realistic latency data)
// ---------------------------------------------------------------------------

function fakeTurnTelemetry(
  turnIndex: number,
  speaker: "caller" | "agent",
  baseMs: number,
  transcript: string,
  responseText: string,
): import("@/db/schema/voice-telemetry").TurnTelemetry {
  const speechDur = 800 + Math.random() * 1200;
  const sttLat = 120 + Math.random() * 80;
  const llmLat = 200 + Math.random() * 300;
  const llmTtft = 80 + Math.random() * 120;
  const ttsLat = 100 + Math.random() * 150;
  const totalResp = sttLat + llmLat + ttsLat;

  return {
    turnIndex,
    speaker,
    vadStartMs: baseMs,
    vadEndMs: baseMs + speechDur,
    sttStartMs: baseMs + speechDur,
    sttEndMs: baseMs + speechDur + sttLat,
    llmStartMs: baseMs + speechDur + sttLat,
    llmFirstTokenMs: baseMs + speechDur + sttLat + llmTtft,
    llmEndMs: baseMs + speechDur + sttLat + llmLat,
    ttsStartMs: baseMs + speechDur + sttLat + llmLat,
    ttsFirstChunkMs: baseMs + speechDur + sttLat + llmLat + 50,
    ttsEndMs: baseMs + speechDur + sttLat + llmLat + ttsLat,
    playbackStartMs: baseMs + speechDur + sttLat + llmLat + ttsLat,
    playbackEndMs: baseMs + speechDur + sttLat + llmLat + ttsLat + 900,
    speechDurationMs: Math.round(speechDur),
    sttLatencyMs: Math.round(sttLat),
    llmLatencyMs: Math.round(llmLat),
    llmTtftMs: Math.round(llmTtft),
    ttsLatencyMs: Math.round(ttsLat),
    totalResponseMs: Math.round(totalResp),
    transcript,
    transcriptConfidence: 0.85 + Math.random() * 0.14,
    responseText,
    responseTokens: 15 + Math.floor(Math.random() * 30),
    overlapWithPrevMs: turnIndex > 0 ? Math.round(Math.random() * 100) : 0,
    gapFromPrevMs: turnIndex > 0 ? Math.round(200 + Math.random() * 400) : 0,
    wasInterruption: false,
  };
}

function buildTurnTelemetry(transcript: { role: "caller" | "agent"; content: string }[]) {
  const turns: import("@/db/schema/voice-telemetry").TurnTelemetry[] = [];
  let baseMs = 1000;
  for (let i = 0; i < transcript.length; i++) {
    const t = transcript[i];
    const next = transcript[i + 1];
    turns.push(fakeTurnTelemetry(i, t.role, baseMs, t.content, next?.content ?? ""));
    baseMs += 2500 + Math.random() * 1500;
  }
  return turns;
}

function buildSessionTelemetry(
  turns: import("@/db/schema/voice-telemetry").TurnTelemetry[],
  totalDurationMs: number,
): import("@/db/schema/voice-telemetry").SessionTelemetry {
  const responses = turns.map((t) => t.totalResponseMs);
  const sorted = [...responses].sort((a, b) => a - b);
  const callerTurns = turns.filter((t) => t.speaker === "caller").length;
  const agentTurns = turns.filter((t) => t.speaker === "agent").length;
  const totalSpeech = turns.reduce((s, t) => s + t.speechDurationMs, 0);

  // Calculate error statistics
  const sttErrors = turns.filter((t) => t.errors?.stt).length;
  const llmErrors = turns.filter((t) => t.errors?.llm).length;
  const ttsErrors = turns.filter((t) => t.errors?.tts).length;
  const totalErrors = sttErrors + llmErrors + ttsErrors;

  return {
    avgResponseMs: Math.round(responses.reduce((a, b) => a + b, 0) / responses.length),
    p50ResponseMs: Math.round(sorted[Math.floor(sorted.length * 0.5)]),
    p95ResponseMs: Math.round(sorted[Math.floor(sorted.length * 0.95)]),
    maxResponseMs: Math.round(Math.max(...responses)),
    minResponseMs: Math.round(Math.min(...responses)),
    avgSttMs: Math.round(turns.reduce((s, t) => s + t.sttLatencyMs, 0) / turns.length),
    avgLlmMs: Math.round(turns.reduce((s, t) => s + t.llmLatencyMs, 0) / turns.length),
    avgLlmTtftMs: Math.round(turns.reduce((s, t) => s + t.llmTtftMs, 0) / turns.length),
    avgTtsMs: Math.round(turns.reduce((s, t) => s + t.ttsLatencyMs, 0) / turns.length),
    totalTurns: turns.length,
    callerTurns,
    agentTurns,
    totalOverlapMs: turns.reduce((s, t) => s + t.overlapWithPrevMs, 0),
    overlapCount: turns.filter((t) => t.overlapWithPrevMs > 50).length,
    interruptionCount: turns.filter((t) => t.wasInterruption).length,
    avgGapMs: Math.round(turns.reduce((s, t) => s + t.gapFromPrevMs, 0) / turns.length),
    avgTranscriptConfidence: +(turns.reduce((s, t) => s + t.transcriptConfidence, 0) / turns.length).toFixed(3),
    totalDurationMs,
    totalSpeechMs: totalSpeech,
    totalSilenceMs: totalDurationMs - totalSpeech,
    totalErrors,
    sttErrorRate: +(sttErrors / turns.length).toFixed(3),
    llmErrorRate: +(llmErrors / turns.length).toFixed(3),
    ttsErrorRate: +(ttsErrors / turns.length).toFixed(3),
  };
}

const turnTelemetry1 = buildTurnTelemetry(transcriptLivekitCheckin);
const turnTelemetry2 = buildTurnTelemetry(transcriptLivekitSikayet);
const sessionTelemetry1 = buildSessionTelemetry(turnTelemetry1, 28000);
const sessionTelemetry2 = buildSessionTelemetry(turnTelemetry2, 30000);

export const demoVoiceTelemetry = [
  {
    id: uuid(),
    sessionId: IDS.lkSession1,
    turnTelemetry: turnTelemetry1,
    sessionTelemetry: sessionTelemetry1,
    voilaScore: {
      overall: 67,
      grade: "C",
      breakdown: {
        speed: 0,
        understanding: 100,
        naturalness: 79,
        taskSuccess: 50,
        errorRecovery: 80,
        languageQuality: 90,
        empathy: 80,
      },
      telemetry: {
        avgResponseMs: sessionTelemetry1.avgResponseMs,
        p95ResponseMs: sessionTelemetry1.p95ResponseMs,
        avgConfidence: sessionTelemetry1.avgTranscriptConfidence,
        totalOverlapMs: sessionTelemetry1.totalOverlapMs,
        overlapCount: sessionTelemetry1.overlapCount,
      },
    } satisfies import("@/lib/evaluation/voila-score").VoilaScoreResult,
    createdAt: daysAgo(0),
    updatedAt: daysAgo(0),
  },
  {
    id: uuid(),
    sessionId: IDS.lkSession2,
    turnTelemetry: turnTelemetry2,
    sessionTelemetry: sessionTelemetry2,
    voilaScore: {
      overall: 73,
      grade: "C",
      breakdown: {
        speed: 45,
        understanding: 85,
        naturalness: 72,
        taskSuccess: 65,
        errorRecovery: 90,
        languageQuality: 88,
        empathy: 85,
      },
      telemetry: {
        avgResponseMs: sessionTelemetry2.avgResponseMs,
        p95ResponseMs: sessionTelemetry2.p95ResponseMs,
        avgConfidence: sessionTelemetry2.avgTranscriptConfidence,
        totalOverlapMs: sessionTelemetry2.totalOverlapMs,
        overlapCount: sessionTelemetry2.overlapCount,
      },
    } satisfies import("@/lib/evaluation/voila-score").VoilaScoreResult,
    createdAt: daysAgo(0),
    updatedAt: daysAgo(0),
  },
];

