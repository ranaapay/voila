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
      name: 'Pizza Siparis Asistani',
      systemPrompt: 'Sen bir pizza siparis hatti temsilcisisin.',
      domain: 'pizza siparisi',
      tags: ['pizza', 'siparis'],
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

    // Main section headers / keywords must be in Turkish (ASCII Turkish used in source)
    expect(prompt).toContain('TURKCE')
    expect(prompt).toContain('Kalite Kriterleri')
    expect(prompt).toContain('Cesitlilik Gereksinimleri')
  })

  it('contains Turkish section headers', () => {
    const prompt = buildGenerationPrompt(makeInput())

    expect(prompt).toContain('Temsilci Baglami')
    expect(prompt).toContain('Cikti Formati')
    expect(prompt).toContain('Iyi Olusturulmus Senaryo Ornekleri')
  })

  it('example scenarios contain Turkish text', () => {
    const prompt = buildGenerationPrompt(makeInput())

    // Examples must include Turkish content
    expect(prompt).toContain('Merhaba')
    expect(prompt).toContain('pepperoni pizza siparisi')
    expect(prompt).toContain('Basit pepperoni pizza siparisi') // example scenario name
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

  it('domain hint extraction works for Turkish agent names', () => {
    const prompt = buildGenerationPrompt(
      makeInput({
        agentContext: {
          id: 'a1',
          name: 'Teknik Destek Hatti',
          systemPrompt: 'Teknik destek temsilcisisin.',
          domain: 'teknik destek',
          tags: ['teknik'],
        },
      })
    )

    expect(prompt).toContain('teknik destek')
  })

  it('domain hint extraction works for English agent names', () => {
    const prompt = buildGenerationPrompt(
      makeInput({
        agentContext: {
          id: 'a2',
          name: 'Travel Booking Assistant',
          systemPrompt: 'You are a travel booking assistant.',
          domain: 'travel',
          tags: ['travel', 'booking'],
        },
      })
    )

    expect(prompt).toContain('seyahat rezervasyonu')
  })

  it('falls back to first word of agent name for unknown domains', () => {
    const prompt = buildGenerationPrompt(
      makeInput({
        agentContext: {
          id: 'a3',
          name: 'Garanti Takip Merkezi',
          systemPrompt: 'Garanti islemleri yonetirsin.',
          domain: 'garanti',
          tags: [],
        },
      })
    )

    // Should fallback to first word lowercase
    expect(prompt).toContain('garanti')
  })

  it('renders base scenario section in Turkish when provided', () => {
    const prompt = buildGenerationPrompt(
      makeInput({
        baseScenario: {
          name: 'Basit Pizza Siparisi',
          description: 'Musteri bir pizza siparis ediyor.',
          personaDescription: 'Kibar bir musteri.',
          goal: 'Pepperoni pizza siparis etmek.',
          successCriteria: 'Temsilci siparisi onaylar.',
        },
      })
    )

    expect(prompt).toContain('Temel Senaryo Baglami')
    expect(prompt).toContain('VARYANTLARINI')
    expect(prompt).toContain('Orijinal Kisi')
    expect(prompt).toContain('Orijinal Hedef')
    expect(prompt).toContain('Basit Pizza Siparisi')
  })

  it('renders task section when no base scenario is provided', () => {
    const prompt = buildGenerationPrompt(makeInput({ baseScenario: undefined }))

    expect(prompt).toContain('Gorev')
    expect(prompt).toContain('YENI test senaryosu')
  })

  it('includes the requested count in the prompt', () => {
    const prompt = buildGenerationPrompt(makeInput({ count: 7 }))

    expect(prompt).toContain('7')
  })
})
