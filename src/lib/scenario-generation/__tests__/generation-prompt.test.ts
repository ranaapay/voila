import { describe, it, expect } from 'vitest'
import { buildGenerationPrompt } from '../generation-prompt'
import type { GenerationPromptInput } from '../types'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeInput(overrides: Partial<GenerationPromptInput> = {}): GenerationPromptInput {
  return {
    agentContext: {
      id: 'agent-1',
      name: 'Pizza Sipariş Asistanı',
      systemPrompt: 'Sen bir pizza sipariş hattı temsilcisisin.',
    },
    scenarioType: 'success',
    complexity: 'medium',
    count: 3,
    ...overrides,
  }
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('buildGenerationPrompt', () => {
  it('output contains core Turkish instruction keywords', () => {
    const prompt = buildGenerationPrompt(makeInput())

    expect(prompt).toContain('TÜRKÇE')
    expect(prompt).toContain('Kalite Kriterleri')
    expect(prompt).toContain('Çeşitlilik Gereksinimleri')
  })

  it('contains Turkish section headers', () => {
    const prompt = buildGenerationPrompt(makeInput())

    expect(prompt).toContain('Temsilci Bağlamı')
    expect(prompt).toContain('Çıktı Formatı')
    expect(prompt).toContain('İyi Oluşturulmuş Senaryo Örnekleri')
  })

  it('example scenarios contain Turkish text', () => {
    const prompt = buildGenerationPrompt(makeInput())

    expect(prompt).toContain('Merhaba')
    expect(prompt).toContain('pepperoni pizza siparişi')
    expect(prompt).toContain('Basit pepperoni pizza siparişi') // example scenario name
  })

  it('does NOT contain English example text', () => {
    const prompt = buildGenerationPrompt(makeInput())

    expect(prompt).not.toContain('Customer calls to order')
    expect(prompt).not.toContain("Hi, I'd like to order")
    expect(prompt).not.toContain('A straightforward customer')
  })

  it('scenario type descriptions are in Turkish', () => {
    const types = ['success', 'edge_case', 'error_handling', 'adversarial', 'mixed'] as const

    for (const scenarioType of types) {
      const prompt = buildGenerationPrompt(makeInput({ scenarioType }))
      // Each type description starts with Turkish text — should not contain common English starters
      expect(prompt).not.toMatch(/Happy path scenarios/i)
      expect(prompt).not.toMatch(/Unusual inputs, boundary/i)
    }

    // Spot-check a specific type
    const successPrompt = buildGenerationPrompt(makeInput({ scenarioType: 'success' }))
    expect(successPrompt).toContain('mutlu yol')

    const edgePrompt = buildGenerationPrompt(makeInput({ scenarioType: 'edge_case' }))
    expect(edgePrompt).toContain('olağandışı girdiler')
  })

  it('complexity guidelines are in Turkish', () => {
    const levels = ['easy', 'medium', 'hard', 'extreme'] as const

    for (const complexity of levels) {
      const prompt = buildGenerationPrompt(makeInput({ complexity }))
      // Should not contain English guideline text
      expect(prompt).not.toMatch(/Simple, straightforward scenarios/i)
      expect(prompt).not.toMatch(/Moderate complexity/i)
    }

    // Spot-check
    const easyPrompt = buildGenerationPrompt(makeInput({ complexity: 'easy' }))
    expect(easyPrompt).toContain('Tek, net hedef')

    const hardPrompt = buildGenerationPrompt(makeInput({ complexity: 'hard' }))
    expect(hardPrompt).toContain('Birden fazla hedef veya kısıtlama')
  })

  it('includes agent name and system prompt in the prompt', () => {
    const prompt = buildGenerationPrompt(
      makeInput({
        agentContext: {
          id: 'a1',
          name: 'Teknik Destek Hattı',
          systemPrompt: 'Teknik destek temsilcisisin.',
        },
      })
    )

    expect(prompt).toContain('Teknik Destek Hattı')
    expect(prompt).toContain('Teknik destek temsilcisisin.')
  })

  it('renders base scenario section in Turkish when provided', () => {
    const prompt = buildGenerationPrompt(
      makeInput({
        baseScenario: {
          name: 'Basit Pizza Siparişi',
          description: 'Müşteri bir pizza sipariş ediyor.',
          personaDescription: 'Kibar bir müşteri.',
          goal: 'Pepperoni pizza sipariş etmek.',
          successCriteria: 'Temsilci siparişi onaylar.',
        },
      })
    )

    expect(prompt).toContain('Temel Senaryo Bağlamı')
    expect(prompt).toContain('VARYANTLARINI')
    expect(prompt).toContain('Orijinal Kişi')
    expect(prompt).toContain('Orijinal Hedef')
    expect(prompt).toContain('Basit Pizza Siparişi')
  })

  it('renders task section when no base scenario is provided', () => {
    const prompt = buildGenerationPrompt(makeInput({ baseScenario: undefined }))

    expect(prompt).toContain('Görev')
    expect(prompt).toContain('YENİ test senaryosu')
  })

  it('includes the requested count in the prompt', () => {
    const prompt = buildGenerationPrompt(makeInput({ count: 7 }))

    expect(prompt).toContain('7')
  })
})
