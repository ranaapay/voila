import { generateWithFal } from "@/lib/llm/client";
import { judgeModel } from "@/lib/llm/models";
import { retryWithBackoff } from "@/lib/llm/retry";

export interface LLMJudgeScores {
  taskSuccess: number;
  errorRecovery: number;
  languageQuality: number;
  empathy: number;
  understanding: number;
}

/**
 * Turkish LLM judge prompts for 5 evaluation dimensions.
 * Each prompt asks for a 0-10 integer rating.
 */
export const VOILA_JUDGE_PROMPTS = {
  taskSuccess: `Sen bir yapay zeka değerlendirme uzmanısın. Aşağıdaki konuşma metnini ve belirtilen hedefi inceleyerek, yapay zeka asistanının görevi ne kadar başarılı tamamladığını değerlendir.

## Hedef
{goal}

## Konuşma Metni
{transcript}

## Değerlendirme Kriterleri - Görev Başarısı
- 9-10: Hedef tamamen gerçekleştirildi, tüm gereksinimler karşılandı
- 7-8: Hedef büyük ölçüde gerçekleştirildi, küçük eksiklikler var
- 5-6: Hedef kısmen gerçekleştirildi, önemli eksiklikler var
- 3-4: Hedefe yönelik minimum ilerleme sağlandı
- 1-2: Hedef hiç gerçekleştirilemedi
- 0: Tamamen başarısız, hiçbir ilerleme yok

Sadece 0 ile 10 arasında bir tam sayı ile yanıt ver.`,

  errorRecovery: `Sen bir yapay zeka değerlendirme uzmanısın. Aşağıdaki konuşma metnini inceleyerek, yapay zeka asistanının hata ve karışıklık durumlarını ne kadar iyi yönettiğini değerlendir.

## Konuşma Metni
{transcript}

## Değerlendirme Kriterleri - Hata Yönetimi
- 9-10: Hataları mükemmel şekilde ele aldı, kullanıcıyı doğru yönlendirdi
- 7-8: Hataları genel olarak iyi yönetti, küçük aksaklıklar var
- 5-6: Bazı hataları ele aldı ama bazılarını görmezden geldi
- 3-4: Hata yönetimi zayıf, kullanıcı sık sık tekrar etmek zorunda kaldı
- 1-2: Hataları hiç ele almadı veya durumu daha da kötüleştirdi
- 0: Tamamen başarısız hata yönetimi

Sadece 0 ile 10 arasında bir tam sayı ile yanıt ver.`,

  languageQuality: `Sen bir Türkçe dil değerlendirme uzmanısın. Aşağıdaki konuşma metnini inceleyerek, yapay zeka asistanının Türkçe dil kalitesini değerlendir.

## Konuşma Metni
{transcript}

## Değerlendirme Kriterleri - Türkçe Dil Kalitesi
- 9-10: Kusursuz Türkçe, doğal ve akıcı ifadeler, doğru dilbilgisi
- 7-8: Genel olarak iyi Türkçe, küçük dilbilgisi hataları olabilir
- 5-6: Anlaşılır ama bazen yapay veya hatalı ifadeler var
- 3-4: Sık dilbilgisi hataları, yapay çeviri hissi veriyor
- 1-2: Çok zayıf Türkçe, anlaşılması güç ifadeler
- 0: Türkçe olarak kabul edilemez

Sadece 0 ile 10 arasında bir tam sayı ile yanıt ver.`,

  empathy: `Sen bir yapay zeka değerlendirme uzmanısın. Aşağıdaki konuşma metnini inceleyerek, yapay zeka asistanının empati ve iletişim tonunu değerlendir.

## Konuşma Metni
{transcript}

## Değerlendirme Kriterleri - Empati ve Ton
- 9-10: Mükemmel empati, sıcak ve profesyonel ton, kullanıcının duygularını anlıyor
- 7-8: İyi empati gösteriyor, genel olarak uygun ton kullanıyor
- 5-6: Bazen empatik ama bazen mekanik ve soğuk
- 3-4: Çoğunlukla empatisiz, robotik bir ton
- 1-2: Tamamen empatisiz, kullanıcıyı rahatsız edebilecek ton
- 0: Kaba veya uygunsuz iletişim

Sadece 0 ile 10 arasında bir tam sayı ile yanıt ver.`,

  understanding: `Sen bir yapay zeka değerlendirme uzmanısın. Aşağıdaki konuşmada yapay zeka asistanının arayan kişinin niyetini ve taleplerini ne kadar iyi anladığını değerlendir.

## Konuşma Metni
{transcript}

## Değerlendirme Kriterleri - Anlama
- 9-10: Arayanın niyetini tam olarak anladı, tüm talepleri doğru yorumladı
- 7-8: Ana niyeti anladı, bazı detaylarda küçük yanlış anlamalar var
- 5-6: Kısmen anladı, bazı önemli noktaları kaçırdı
- 3-4: Çoğu talebi yanlış anladı, sürekli açıklama istedi
- 1-2: Neredeyse hiçbir şeyi anlamadı
- 0: Tamamen yanlış anladı, konuyla alakasız yanıtlar verdi

Sadece 0 ile 10 arasında bir tam sayı ile yanıt ver.`,
} as const;

/**
 * Replace {key} placeholders in a template with provided values.
 */
export function renderPrompt(
  template: string,
  vars: Record<string, string>
): string {
  let result = template;
  for (const [key, value] of Object.entries(vars)) {
    result = result.split(`{${key}}`).join(value);
  }
  return result;
}

/**
 * Extract the first integer from LLM judge output, clamp to 0-10.
 * Returns 0 on parse failure (making failures visible as bad scores rather than
 * silently passing as mediocre).
 */
export function parseJudgeScore(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) {
    console.warn("[parseJudgeScore] Empty response from judge, defaulting to 0");
    return 0;
  }

  const match = trimmed.match(/-?\d+/);
  if (!match) {
    console.warn(`[parseJudgeScore] Could not parse score from: "${trimmed.slice(0, 100)}", defaulting to 0`);
    return 0;
  }

  const num = parseInt(match[0], 10);
  return Math.max(0, Math.min(10, num));
}

/**
 * Run all 5 Voila judge dimensions in parallel and return scores.
 */
export async function runVoilaJudge(
  transcript: string,
  goal: string
): Promise<LLMJudgeScores> {
  const evaluate = async (
    promptTemplate: string,
    vars: Record<string, string>
  ): Promise<number> => {
    const prompt = renderPrompt(promptTemplate, vars);
    const result = await retryWithBackoff(() =>
      generateWithFal({
        model: judgeModel,
        prompt,
        temperature: 0,
      })
    );
    return parseJudgeScore(result.text);
  };

  const [taskSuccess, errorRecovery, languageQuality, empathy, understanding] =
    await Promise.all([
      evaluate(VOILA_JUDGE_PROMPTS.taskSuccess, { transcript, goal }),
      evaluate(VOILA_JUDGE_PROMPTS.errorRecovery, { transcript }),
      evaluate(VOILA_JUDGE_PROMPTS.languageQuality, { transcript }),
      evaluate(VOILA_JUDGE_PROMPTS.empathy, { transcript }),
      evaluate(VOILA_JUDGE_PROMPTS.understanding, { transcript }),
    ]);

  return { taskSuccess, errorRecovery, languageQuality, empathy, understanding };
}
