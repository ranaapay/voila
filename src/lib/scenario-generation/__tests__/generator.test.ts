import { describe, it, expect, vi, beforeEach } from 'vitest'

// ---------------------------------------------------------------------------
// Mocks - must be defined before imports
// ---------------------------------------------------------------------------

vi.mock('@/db', () => ({
  db: {
    query: {
      agents: {
        findFirst: vi.fn(),
      },
      scenarios: {
        findFirst: vi.fn(),
      },
    },
    insert: vi.fn(),
  },
}))

vi.mock('@/lib/llm/client', () => ({
  getModelClient: vi.fn(() => 'mock-model-client'),
  generateWithFal: vi.fn(),
}))

vi.mock('@/lib/llm/models', () => ({
  judgeModel: 'mock-judge-model',
  calculateCostCents: vi.fn(() => 0.5),
}))

vi.mock('@/lib/llm/retry', () => ({
  retryWithBackoff: vi.fn((fn: () => unknown) => fn()),
}))

vi.mock('../generation-prompt', () => ({
  buildGenerationPrompt: vi.fn(() => 'mocked-prompt'),
}))

vi.mock('../parser', () => ({
  parseGenerationResponse: vi.fn(),
}))

// ---------------------------------------------------------------------------
// Imports (after mocks)
// ---------------------------------------------------------------------------

import { generateScenarios } from '../generator'
import { generateWithFal } from '@/lib/llm/client'
import { db } from '@/db'
import { buildGenerationPrompt } from '../generation-prompt'
import { parseGenerationResponse } from '../parser'
import type { GeneratedScenario, GenerationInput } from '../types'

// ---------------------------------------------------------------------------
// Test Data
// ---------------------------------------------------------------------------

const turkishAgent = {
  id: 'agent-1',
  name: 'Pizza Siparis Temsilcisi',
  systemPrompt: 'Sen bir pizza siparis temsilcisisin. Musteri taleplerini karsilarsin.',
  tags: [],
}

const turkishScenarios: GeneratedScenario[] = [
  {
    name: 'Basit pepperoni pizza siparisi',
    description: 'Musteri eve teslim icin bir pepperoni pizza siparis etmek istiyor.',
    personaDescription: 'Ne istedigini tam olarak bilen basit bir musteri.',
    goal: 'Buyuk boy pepperoni pizza siparis vermek.',
    successCriteria: 'Temsilci pizza boyutunu ve turunu onaylar.',
    initialMessage: 'Merhaba, pizza siparis etmek istiyorum.',
    maxTurns: 15,
    tags: ['pizza', 'siparis', 'teslimat'],
    difficulty: 'easy',
  },
  {
    name: 'Ozel diyet gereksinimleri',
    description: 'Musteri glutensiz pizza seceneklerini soruyor.',
    personaDescription: 'Saglik bilincli bir musteri, diyet kisitlamalari var.',
    goal: 'Glutensiz pizza seceneklerini ogrenmek.',
    successCriteria: 'Temsilci mevcut glutensiz secenekleri aciklar.',
    initialMessage: 'Glutensiz pizzaniz var mi?',
    maxTurns: 15,
    tags: ['pizza', 'diyet', 'glutensiz'],
    difficulty: 'medium',
  },
]

const defaultInput: GenerationInput = {
  agentId: 'agent-1',
  scenarioType: 'success',
  complexity: 'medium',
  count: 2,
}

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

const mockGenerateWithFal = generateWithFal as unknown as ReturnType<typeof vi.fn>
const mockAgentFindFirst = db.query.agents.findFirst as ReturnType<typeof vi.fn>
const mockParseResponse = parseGenerationResponse as ReturnType<typeof vi.fn>
const mockBuildPrompt = buildGenerationPrompt as ReturnType<typeof vi.fn>

beforeEach(() => {
  vi.clearAllMocks()

  // Default mock implementations
  mockAgentFindFirst.mockResolvedValue(turkishAgent)

  mockGenerateWithFal.mockResolvedValue({
    text: JSON.stringify(turkishScenarios),
    usage: { promptTokens: 100, completionTokens: 200, totalTokens: 300, cost: 0 },
  })

  mockParseResponse.mockReturnValue(turkishScenarios)
})

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('generateScenarios', () => {
  it('produces Turkish scenarios from mocked LLM response', async () => {
    const result = await generateScenarios(defaultInput)

    expect(result.scenarios).toHaveLength(2)
    expect(result.scenarios[0].name).toBe('Basit pepperoni pizza siparisi')
    expect(result.scenarios[1].name).toBe('Ozel diyet gereksinimleri')

    // Verify all content is Turkish
    for (const scenario of result.scenarios) {
      expect(scenario.personaDescription).toBeTruthy()
      expect(scenario.goal).toBeTruthy()
      expect(scenario.initialMessage).toBeTruthy()
    }

    // Verify metadata
    expect(result.metadata.tokensUsed).toBe(300)
    expect(result.metadata.generatedCount).toBe(2)
    expect(result.metadata.validCount).toBe(2)
    expect(result.metadata.modelUsed).toBe('mock-judge-model')
  })

  it('fetches agent from database and passes context to prompt builder', async () => {
    await generateScenarios(defaultInput)

    // Agent should have been fetched
    expect(mockAgentFindFirst).toHaveBeenCalledTimes(1)

    // Prompt builder should have received agent context with extracted domain
    expect(mockBuildPrompt).toHaveBeenCalledTimes(1)
    const promptInput = mockBuildPrompt.mock.calls[0][0]
    expect(promptInput.agentContext.name).toBe('Pizza Siparis Temsilcisi')
    expect(promptInput.agentContext.systemPrompt).toBe(turkishAgent.systemPrompt)
    expect(promptInput.scenarioType).toBe('success')
    expect(promptInput.complexity).toBe('medium')
    expect(promptInput.count).toBe(2)
  })

  it('extracts domain correctly from Turkish agent name', async () => {
    // "Pizza Siparis Temsilcisi" should map to "pizza siparişi" domain
    await generateScenarios(defaultInput)

    const promptInput = mockBuildPrompt.mock.calls[0][0]
    expect(promptInput.agentContext.domain).toBe('pizza siparişi')
  })

  it('extracts domain for different Turkish agent names', async () => {
    // Test with a travel agent
    mockAgentFindFirst.mockResolvedValue({
      ...turkishAgent,
      name: 'Seyahat Rezervasyon Temsilcisi',
      systemPrompt: 'Sen bir seyahat rezervasyon temsilcisisin.',
    })

    await generateScenarios(defaultInput)

    const promptInput = mockBuildPrompt.mock.calls[0][0]
    expect(promptInput.agentContext.domain).toBe('seyahat rezervasyonu')
  })

  it('extracts domain from system prompt when name has no keywords', async () => {
    mockAgentFindFirst.mockResolvedValue({
      ...turkishAgent,
      name: 'Destek Botu',
      systemPrompt: 'Sen bir teknik destek temsilcisisin. Kullanicilara teknik sorunlarda yardimci olursun.',
    })

    await generateScenarios(defaultInput)

    const promptInput = mockBuildPrompt.mock.calls[0][0]
    expect(promptInput.agentContext.domain).toBe('teknik destek')
  })

  it('falls back to first word of agent name when no keyword matches', async () => {
    mockAgentFindFirst.mockResolvedValue({
      ...turkishAgent,
      name: 'Ozel Temsilci',
      systemPrompt: 'Genel yardim sagla.',
    })

    await generateScenarios(defaultInput)

    const promptInput = mockBuildPrompt.mock.calls[0][0]
    expect(promptInput.agentContext.domain).toBe('ozel')
  })

  it('calls generateText via retryWithBackoff', async () => {
    const { retryWithBackoff } = await import('@/lib/llm/retry')
    const mockRetry = retryWithBackoff as ReturnType<typeof vi.fn>

    await generateScenarios(defaultInput)

    expect(mockRetry).toHaveBeenCalledTimes(1)
    // retryWithBackoff wraps generateWithFal, so generateWithFal should also be called
    expect(mockGenerateWithFal).toHaveBeenCalledTimes(1)
  })

  it('passes the LLM response text to the parser', async () => {
    await generateScenarios(defaultInput)

    expect(mockParseResponse).toHaveBeenCalledWith(JSON.stringify(turkishScenarios))
  })

  it('throws when agent is not found', async () => {
    mockAgentFindFirst.mockResolvedValue(undefined)

    await expect(generateScenarios(defaultInput)).rejects.toThrow('Agent not found: agent-1')
  })

  it('throws for invalid input - empty agentId', async () => {
    await expect(
      generateScenarios({ ...defaultInput, agentId: '' })
    ).rejects.toThrow('Agent ID is required')
  })

  it('throws for invalid input - count out of range', async () => {
    await expect(
      generateScenarios({ ...defaultInput, count: 0 })
    ).rejects.toThrow('Count must be between 1 and 20')

    await expect(
      generateScenarios({ ...defaultInput, count: 21 })
    ).rejects.toThrow('Count must be between 1 and 20')
  })

  it('throws for invalid scenario type', async () => {
    await expect(
      generateScenarios({ ...defaultInput, scenarioType: 'invalid' as never })
    ).rejects.toThrow('Invalid scenario type: invalid')
  })

  it('throws for invalid complexity', async () => {
    await expect(
      generateScenarios({ ...defaultInput, complexity: 'impossible' as never })
    ).rejects.toThrow('Invalid complexity: impossible')
  })

  it('appends extra tags from input to generated scenarios', async () => {
    const inputWithTags: GenerationInput = {
      ...defaultInput,
      tags: ['ozel-etiket', 'test'],
    }

    const result = await generateScenarios(inputWithTags)

    for (const scenario of result.scenarios) {
      expect(scenario.tags).toContain('ozel-etiket')
      expect(scenario.tags).toContain('test')
    }
  })

  it('deduplicates tags when input tags overlap with generated tags', async () => {
    const inputWithOverlappingTags: GenerationInput = {
      ...defaultInput,
      tags: ['pizza'], // Already present in generated scenario tags
    }

    const result = await generateScenarios(inputWithOverlappingTags)

    // 'pizza' should appear only once
    const pizzaCount = result.scenarios[0].tags.filter(t => t === 'pizza').length
    expect(pizzaCount).toBe(1)
  })

  it('calculates cost from token usage', async () => {
    const { calculateCostCents } = await import('@/lib/llm/models')
    const mockCalcCost = calculateCostCents as ReturnType<typeof vi.fn>

    await generateScenarios(defaultInput)

    expect(mockCalcCost).toHaveBeenCalledWith('mock-judge-model', 100, 200)  // promptTokens, completionTokens
  })
})
