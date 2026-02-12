import { describe, it, expect } from 'vitest'
import { validateGeneratedScenario, validateScenarioBatch } from '../validator'
import type { GeneratedScenario } from '../types'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeScenario(overrides: Partial<GeneratedScenario> = {}): GeneratedScenario {
  return {
    name: 'Yanlis siparis sikayeti',
    description: 'Musteri yanlis pizza teslim edildigini bildirmek icin ariyor.',
    personaDescription:
      'Pepperoni yerine Havai pizzasi alan sinirli ama makul bir musteri. Duzeltilmesini istiyor ama saldirgan degil.',
    goal: 'Ekstra ucret odemeden yeni bir pepperoni pizza gonderilmesini saglamak.',
    successCriteria: 'Temsilci ozur diler, hatayi kabul eder ve dogru detaylarla ucretsiz degisim ayarlar.',
    initialMessage: 'Merhaba, az once pizza teslimatim geldi ve tamamen yanlis.',
    maxTurns: 15,
    tags: ['pizza', 'sikayet', 'degisim'],
    difficulty: 'medium',
    ...overrides,
  }
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('validateGeneratedScenario', () => {
  it('valid Turkish scenario passes validation', () => {
    const result = validateGeneratedScenario(makeScenario())

    expect(result.isValid).toBe(true)
    expect(result.errors).toHaveLength(0)
  })

  it('detects Turkish generic persona "Bir musteri"', () => {
    const result = validateGeneratedScenario(
      makeScenario({
        personaDescription: 'Bir müşteri telefon ile pizza siparis vermek istiyor ve nazik bir sekilde konusuyor.',
      })
    )

    // Generic persona is a warning, not an error
    expect(result.isValid).toBe(true)
    expect(result.warnings).toEqual(
      expect.arrayContaining([expect.stringContaining('generic')])
    )
  })

  it('detects Turkish generic persona "Bir kullanici"', () => {
    const result = validateGeneratedScenario(
      makeScenario({
        personaDescription: 'Bir kullanıcı teknik destek hattini aramiş ve problemini anlatmak istiyor burada.',
      })
    )

    expect(result.warnings).toEqual(
      expect.arrayContaining([expect.stringContaining('generic')])
    )
  })

  it('detects Turkish generic goal phrases', () => {
    // A goal stuffed with many generic phrases should be flagged
    const result = validateGeneratedScenario(
      makeScenario({
        goal: 'Yardım almak, soru sormak, bilgi almak, öğrenmek, konuşmak, bilgi edinmek, iletişime geçmek, danışmak ve daha fazlası.',
      })
    )

    expect(result.warnings).toEqual(
      expect.arrayContaining([expect.stringContaining('generic')])
    )
  })

  it('Turkish measurable success criteria keywords pass', () => {
    // The validator checks for Turkish keywords with diacritics (onaylar, sağlar, açıklar, önerir, etc.)
    const turkishCriteria = [
      'Temsilci siparişi onaylar ve teslimat süresini bildirir.',
      'Temsilci sorunu çözer ve müşteri memnuniyetini sağlar.',
      'Temsilci özür diler ve doğru ürün gönderilmesini ayarlar.',
      'Temsilci detaylı olarak açıklar ve alternatif önerir.',
    ]

    for (const criteria of turkishCriteria) {
      const result = validateGeneratedScenario(makeScenario({ successCriteria: criteria }))
      // Should NOT warn about measurability
      const measurabilityWarning = result.warnings.find(w => w.includes('measurable'))
      expect(measurabilityWarning).toBeUndefined()
    }
  })

  it('detects Turkish placeholder "YAPILACAK"', () => {
    const result = validateGeneratedScenario(
      makeScenario({ goal: 'YAPILACAK: Bu hedef doldurulacak.' })
    )

    expect(result.isValid).toBe(false)
    expect(result.errors).toEqual(
      expect.arrayContaining([expect.stringContaining('placeholder')])
    )
  })

  it('detects Turkish placeholder patterns like "[buraya ...]"', () => {
    const result = validateGeneratedScenario(
      makeScenario({ description: 'Musteri [buraya aciklama ekleyin] islemini yapmak istiyor.' })
    )

    expect(result.isValid).toBe(false)
    expect(result.errors).toEqual(
      expect.arrayContaining([expect.stringContaining('placeholder')])
    )
  })

  it('still detects English placeholders', () => {
    const result = validateGeneratedScenario(
      makeScenario({ name: 'Test with [domain] placeholder' })
    )

    expect(result.isValid).toBe(false)
    expect(result.errors).toEqual(
      expect.arrayContaining([expect.stringContaining('placeholder')])
    )
  })

  it('still detects TODO placeholder', () => {
    const result = validateGeneratedScenario(
      makeScenario({ description: 'TODO: fill this in later' })
    )

    expect(result.isValid).toBe(false)
  })

  it('reports error for missing name', () => {
    const result = validateGeneratedScenario(makeScenario({ name: '' }))

    expect(result.isValid).toBe(false)
    expect(result.errors).toEqual(
      expect.arrayContaining([expect.stringContaining('Name')])
    )
  })

  it('warns on short persona description', () => {
    const result = validateGeneratedScenario(
      makeScenario({ personaDescription: 'Kisa bir aciklama.' })
    )

    expect(result.isValid).toBe(true)
    expect(result.warnings).toEqual(
      expect.arrayContaining([expect.stringContaining('short')])
    )
  })

  it('warns on very low maxTurns', () => {
    const result = validateGeneratedScenario(makeScenario({ maxTurns: 3 }))

    expect(result.warnings).toEqual(
      expect.arrayContaining([expect.stringContaining('low')])
    )
  })

  it('warns when tags are empty', () => {
    const result = validateGeneratedScenario(makeScenario({ tags: [] }))

    expect(result.warnings).toEqual(
      expect.arrayContaining([expect.stringContaining('tags')])
    )
  })
})

describe('validateScenarioBatch', () => {
  it('correctly separates valid and invalid Turkish scenarios', () => {
    const valid1 = makeScenario({ name: 'Gecerli Senaryo 1' })
    const valid2 = makeScenario({ name: 'Gecerli Senaryo 2' })
    const invalid1 = makeScenario({ name: '', goal: '' }) // missing required fields
    const invalid2 = makeScenario({ name: 'YAPILACAK senaryosu' }) // placeholder in name

    const result = validateScenarioBatch([valid1, valid2, invalid1, invalid2])

    expect(result.valid).toHaveLength(2)
    expect(result.invalid).toHaveLength(2)
    expect(result.valid[0].name).toBe('Gecerli Senaryo 1')
    expect(result.valid[1].name).toBe('Gecerli Senaryo 2')
  })

  it('collects warnings from valid scenarios', () => {
    const withWarning = makeScenario({ tags: [], name: 'Uyarili Senaryo' })
    const result = validateScenarioBatch([withWarning])

    expect(result.valid).toHaveLength(1)
    expect(result.allWarnings.length).toBeGreaterThan(0)
    expect(result.allWarnings[0]).toContain('Uyarili Senaryo')
  })
})
