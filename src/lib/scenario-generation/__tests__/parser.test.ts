import { describe, it, expect } from 'vitest'
import { parseGenerationResponse } from '../parser'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeTurkishScenarioJSON(overrides: Record<string, unknown> = {}): string {
  const scenario = {
    name: 'Ozel diyet gereksinimleri',
    description: 'Musterinin kolayca karsilanamayabilecek ozel diyet gereksinimleri var.',
    personaDescription:
      'Birden fazla diyet kisitlamasi olan saglik bilincli bir musteri: glutensiz, sutsuz, az tuzlu.',
    goal: 'Tum diyet kisitlamalarini karsilayan bir pizza secenegi bulmak.',
    successCriteria: 'Temsilci mevcut secenekleri acikca anlatir ve alternatif onerir.',
    initialMessage: 'Merhaba, bazi diyet kisitlamalarim var.',
    maxTurns: 20,
    tags: ['pizza', 'diyet', 'uc-durum'],
    difficulty: 'medium',
    ...overrides,
  }
  return JSON.stringify(scenario)
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('parseGenerationResponse', () => {
  it('parses valid Turkish JSON scenarios', () => {
    const json = `[${makeTurkishScenarioJSON()}]`
    const result = parseGenerationResponse(json)

    expect(result).toHaveLength(1)
    expect(result[0].name).toBe('Ozel diyet gereksinimleri')
    expect(result[0].goal).toBe('Tum diyet kisitlamalarini karsilayan bir pizza secenegi bulmak.')
    expect(result[0].tags).toEqual(['pizza', 'diyet', 'uc-durum'])
  })

  it('preserves Turkish characters (c, g, i, o, s, u, I) in output', () => {
    const scenario = {
      name: 'Ozel karakterli senaryo',
      description: 'Aciklama: cesitli Turkce karakterler iceriyor.',
      personaDescription:
        'Muşteri çok özel istekleri olan biri. Güneş gören bir masada oturmak istiyor ve ıspanaklı börek seçeneği arıyor.',
      goal: 'Işıklı masada öğle yemeği için ıspanaklı börek ve şalgam suyu sipariş etmek.',
      successCriteria: 'Temsilci siparişi doğrular ve müşteriye tahmini süreyi bildirir.',
      initialMessage: 'Merhaba, öğle yemeği için bir şeyler sipariş etmek istiyorum.',
      maxTurns: 15,
      tags: ['türkçe', 'özel'],
      difficulty: 'medium',
    }

    const json = JSON.stringify([scenario])
    const result = parseGenerationResponse(json)

    expect(result).toHaveLength(1)
    // Verify specific Turkish characters survive round-trip
    expect(result[0].personaDescription).toContain('ç')
    expect(result[0].personaDescription).toContain('ö')
    expect(result[0].personaDescription).toContain('ğ')
    expect(result[0].personaDescription).toContain('ü')
    expect(result[0].goal).toContain('ş')
    expect(result[0].goal).toContain('ı')
    expect(result[0].initialMessage).toContain('ö') // öğle
    expect(result[0].successCriteria).toContain('ş') // siparişi
    expect(result[0].successCriteria).toContain('ü') // müşteriye
  })

  it('handles markdown code fences around Turkish content', () => {
    const inner = `[${makeTurkishScenarioJSON()}]`
    const wrapped = '```json\n' + inner + '\n```'

    const result = parseGenerationResponse(wrapped)

    expect(result).toHaveLength(1)
    expect(result[0].name).toBe('Ozel diyet gereksinimleri')
  })

  it('handles plain code fences (no json tag)', () => {
    const inner = `[${makeTurkishScenarioJSON()}]`
    const wrapped = '```\n' + inner + '\n```'

    const result = parseGenerationResponse(wrapped)

    expect(result).toHaveLength(1)
  })

  it('rejects scenarios with placeholder text', () => {
    // All scenarios contain placeholders -> should throw
    const json = JSON.stringify([
      {
        name: 'Test [domain] placeholder',
        description: 'A scenario with {variable} inside',
        personaDescription: 'A persona with TODO items that need filling in for a longer description.',
        goal: '[your goal here] should be replaced with something real and meaningful.',
        successCriteria: 'Verify the task',
        maxTurns: 10,
        tags: ['test'],
      },
    ])

    expect(() => parseGenerationResponse(json)).toThrow()
  })

  it('rejects scenarios with Turkish placeholder YAPILACAK', () => {
    const json = JSON.stringify([
      {
        name: 'YAPILACAK senaryosu',
        description: 'Bu senaryo henuz tamamlanmadi.',
        personaDescription: 'Bu kisi aciklamasi henuz yazilmadi ama yeterince uzun olmasi gerekiyor.',
        goal: 'Bu hedef henuz belirlenmedi ama yeterince uzun.',
        successCriteria: 'Temsilci onaylar',
        maxTurns: 15,
        tags: ['test'],
      },
    ])

    expect(() => parseGenerationResponse(json)).toThrow()
  })

  it('handles single object (not array) response', () => {
    const json = makeTurkishScenarioJSON()

    const result = parseGenerationResponse(json)

    expect(result).toHaveLength(1)
    expect(result[0].name).toBe('Ozel diyet gereksinimleri')
  })

  it('parses multiple Turkish scenarios', () => {
    const scenario1 = makeTurkishScenarioJSON({ name: 'Senaryo bir' })
    const scenario2 = makeTurkishScenarioJSON({ name: 'Senaryo iki' })
    const json = `[${scenario1}, ${scenario2}]`

    const result = parseGenerationResponse(json)

    expect(result).toHaveLength(2)
    expect(result[0].name).toBe('Senaryo bir')
    expect(result[1].name).toBe('Senaryo iki')
  })

  it('filters out invalid scenarios and keeps valid ones', () => {
    const valid = makeTurkishScenarioJSON({ name: 'Gecerli senaryo' })
    // Invalid: missing required field personaDescription
    const invalid = JSON.stringify({
      name: 'Eksik senaryo',
      description: 'Aciklama var.',
      personaDescription: '',
      goal: 'Bir hedef.',
      successCriteria: 'Kriter',
      maxTurns: 10,
      tags: [],
    })
    const json = `[${valid}, ${invalid}]`

    const result = parseGenerationResponse(json)

    expect(result).toHaveLength(1)
    expect(result[0].name).toBe('Gecerli senaryo')
  })

  it('throws when JSON is completely invalid', () => {
    expect(() => parseGenerationResponse('not json at all {{')).toThrow()
  })

  it('extracts JSON array from surrounding text', () => {
    const inner = `[${makeTurkishScenarioJSON()}]`
    const wrapped = `Here are the scenarios:\n${inner}\n\nI hope these help!`

    const result = parseGenerationResponse(wrapped)

    expect(result).toHaveLength(1)
  })
})
