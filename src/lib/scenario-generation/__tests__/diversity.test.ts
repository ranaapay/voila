import { describe, it, expect } from 'vitest'
import { ensureDiversity, analyzeDiversity } from '../diversity'
import type { GeneratedScenario } from '../types'

// ---------------------------------------------------------------------------
// Factory Helper
// ---------------------------------------------------------------------------

function makeScenario(overrides: Partial<GeneratedScenario> = {}): GeneratedScenario {
  return {
    name: 'Basit pizza siparisi',
    description: 'Musteri eve teslim icin pizza siparis etmek istiyor.',
    personaDescription: 'Kibar ve sabırli bir musteri, ne istedigini biliyor.',
    goal: 'Buyuk boy Margarita pizza siparis vermek.',
    successCriteria: 'Temsilci siparisi doğru şekilde alir ve teslimat suresini bildirir.',
    initialMessage: 'Merhaba, pizza siparis etmek istiyorum.',
    maxTurns: 15,
    tags: ['pizza', 'siparis', 'teslimat'],
    difficulty: 'easy',
    ...overrides,
  }
}

// ---------------------------------------------------------------------------
// ensureDiversity
// ---------------------------------------------------------------------------

describe('ensureDiversity', () => {
  it('filters similar Turkish scenarios with the same persona and goal', () => {
    const scenarios = [
      makeScenario({
        name: 'Pizza siparisi 1',
        personaDescription: 'Kibar ve sabırli bir musteri, ne istedigini biliyor.',
        goal: 'Buyuk boy Margarita pizza siparis vermek.',
        tags: ['pizza', 'siparis'],
      }),
      makeScenario({
        name: 'Pizza siparisi 2',
        // Almost identical persona & goal - should be filtered
        personaDescription: 'Kibar ve sabırli bir musteri, ne istedigini biliyor.',
        goal: 'Buyuk boy Margarita pizza siparis vermek.',
        tags: ['pizza', 'siparis'],
      }),
    ]

    const result = ensureDiversity(scenarios, { similarityThreshold: 0.7 })

    // Second scenario should be removed because it's too similar
    expect(result).toHaveLength(1)
    expect(result[0].name).toBe('Pizza siparisi 1')
  })

  it('keeps genuinely different Turkish scenarios', () => {
    const scenarios = [
      makeScenario({
        name: 'Pizza siparisi',
        personaDescription: 'Kibar ve sabırli bir musteri, ne istedigini biliyor.',
        goal: 'Buyuk boy Margarita pizza siparis vermek.',
        initialMessage: 'Merhaba, pizza siparis etmek istiyorum.',
        tags: ['pizza', 'siparis'],
      }),
      makeScenario({
        name: 'Teknik destek talebi',
        personaDescription: 'Internet baglantisi kesilmis sinirli bir kullanici.',
        goal: 'Internet baglanti sorununu cozmek icin teknik destek almak.',
        initialMessage: 'Internetim calismıyor, yardim eder misiniz?',
        tags: ['teknik', 'destek', 'internet'],
      }),
      makeScenario({
        name: 'Ucak bileti rezervasyonu',
        personaDescription: 'Yaz tatili icin ucak bileti arayan bir aile babasi.',
        goal: 'Istanbul-Antalya ucak bileti rezervasyonu yapmak.',
        initialMessage: 'Antalya icin ucus var mi bakabilir misiniz?',
        tags: ['seyahat', 'ucak', 'rezervasyon'],
      }),
    ]

    const result = ensureDiversity(scenarios, { similarityThreshold: 0.7 })

    // All three are genuinely different and should be kept
    expect(result).toHaveLength(3)
  })

  it('returns input as-is when length is at or below minScenarios', () => {
    const scenarios = [makeScenario()]

    const result = ensureDiversity(scenarios, { minScenarios: 2 })

    expect(result).toHaveLength(1)
    expect(result).toEqual(scenarios)
  })

  it('uses default threshold of 0.7 when not specified', () => {
    const scenarios = [
      makeScenario({
        name: 'Senaryo A',
        personaDescription: 'Kibar musteri pizza siparis vermek istiyor.',
        goal: 'Pizza siparis vermek.',
        tags: ['pizza'],
      }),
      makeScenario({
        name: 'Senaryo B',
        personaDescription: 'Kibar musteri pizza siparis vermek istiyor.',
        goal: 'Pizza siparis vermek.',
        tags: ['pizza'],
      }),
    ]

    const result = ensureDiversity(scenarios)

    // Near-identical should be filtered with default threshold
    expect(result).toHaveLength(1)
  })
})

// ---------------------------------------------------------------------------
// analyzeDiversity
// ---------------------------------------------------------------------------

describe('analyzeDiversity', () => {
  it('reports low similarity for diverse Turkish content', () => {
    const scenarios = [
      makeScenario({
        name: 'Pizza siparisi',
        personaDescription: 'Kibar ve sabırli bir musteri, ne istedigini biliyor.',
        goal: 'Buyuk boy Margarita pizza siparis vermek.',
        initialMessage: 'Merhaba, pizza siparis etmek istiyorum.',
        tags: ['pizza', 'siparis'],
      }),
      makeScenario({
        name: 'Teknik destek talebi',
        personaDescription: 'Internet baglantisi kesilmis sinirli bir kullanici.',
        goal: 'Internet baglanti sorununu cozmek icin teknik destek almak.',
        initialMessage: 'Internetim calismıyor, yardim eder misiniz?',
        tags: ['teknik', 'destek', 'internet'],
      }),
    ]

    const analysis = analyzeDiversity(scenarios)

    expect(analysis.totalScenarios).toBe(2)
    // Two very different scenarios should have low similarity
    expect(analysis.averageSimilarity).toBeLessThan(0.3)
    expect(analysis.maxSimilarity).toBeLessThan(0.3)
    expect(analysis.pairwiseSimilarities).toHaveLength(1)
    expect(analysis.pairwiseSimilarities[0].scenario1).toBe('Pizza siparisi')
    expect(analysis.pairwiseSimilarities[0].scenario2).toBe('Teknik destek talebi')
  })

  it('reports high similarity for near-duplicate Turkish content', () => {
    const scenarios = [
      makeScenario({
        name: 'Pizza siparisi 1',
        personaDescription: 'Kibar musteri pizza siparis vermek istiyor.',
        goal: 'Pizza siparis vermek.',
        tags: ['pizza'],
      }),
      makeScenario({
        name: 'Pizza siparisi 2',
        personaDescription: 'Kibar musteri pizza siparis vermek istiyor.',
        goal: 'Pizza siparis vermek.',
        tags: ['pizza'],
      }),
    ]

    const analysis = analyzeDiversity(scenarios)

    expect(analysis.totalScenarios).toBe(2)
    expect(analysis.averageSimilarity).toBeGreaterThan(0.5)
    expect(analysis.maxSimilarity).toBeGreaterThan(0.5)
  })

  it('handles single scenario', () => {
    const analysis = analyzeDiversity([makeScenario()])

    expect(analysis.totalScenarios).toBe(1)
    expect(analysis.averageSimilarity).toBe(0)
    expect(analysis.maxSimilarity).toBe(0)
    expect(analysis.pairwiseSimilarities).toHaveLength(0)
  })

  it('handles empty array', () => {
    const analysis = analyzeDiversity([])

    expect(analysis.totalScenarios).toBe(0)
    expect(analysis.averageSimilarity).toBe(0)
    expect(analysis.maxSimilarity).toBe(0)
    expect(analysis.pairwiseSimilarities).toHaveLength(0)
  })

  it('sorts pairwise similarities descending and caps at 10', () => {
    // Create 5 diverse scenarios => 10 pairs (5 choose 2)
    const scenarios = [
      makeScenario({ name: 'A', personaDescription: 'Sabırsız musteri', goal: 'Siparis iptal etmek', tags: ['iptal'] }),
      makeScenario({ name: 'B', personaDescription: 'Internet sorunu olan kullanici', goal: 'Modem sifirlamak', tags: ['teknik'] }),
      makeScenario({ name: 'C', personaDescription: 'Tatil planlayan aile', goal: 'Otel rezervasyonu yapmak', tags: ['seyahat'] }),
      makeScenario({ name: 'D', personaDescription: 'Iade isteyen musteri', goal: 'Urun iadesi yapmak', tags: ['iade'] }),
      makeScenario({ name: 'E', personaDescription: 'Yeni abone olan kullanici', goal: 'Paket degistirmek', tags: ['abone'] }),
    ]

    const analysis = analyzeDiversity(scenarios)

    expect(analysis.totalScenarios).toBe(5)
    // 5 choose 2 = 10 pairs, capped at 10
    expect(analysis.pairwiseSimilarities.length).toBeLessThanOrEqual(10)

    // Verify descending sort
    for (let i = 1; i < analysis.pairwiseSimilarities.length; i++) {
      expect(analysis.pairwiseSimilarities[i - 1].similarity)
        .toBeGreaterThanOrEqual(analysis.pairwiseSimilarities[i].similarity)
    }
  })
})
