/**
 * AI Scenario Generation - Core Generator
 *
 * Generates test scenarios using LLMs.
 * Handles prompt building, LLM calls, parsing, validation, and cost tracking.
 */

import { generateText } from 'ai'
import { getModelClient } from '@/lib/llm/client'
import { judgeModel, calculateCostCents } from '@/lib/llm/models'
import { retryWithBackoff } from '@/lib/llm/retry'
import { db } from '@/db'
import { agents, scenarios as scenariosTable } from '@/db/schema'
import { eq } from 'drizzle-orm'
import { buildGenerationPrompt } from './generation-prompt'
import { parseGenerationResponse } from './parser'
import type {
  GenerationInput,
  GenerationResult,
  GeneratedScenario,
  AgentContext,
  ScenarioGenerationError,
} from './types'

// ---------------------------------------------------------------------------
// Main Generation Function
// ---------------------------------------------------------------------------

/**
 * Generate test scenarios using AI.
 *
 * Process:
 * 1. Fetch agent context from database
 * 2. Optionally fetch base scenario if provided
 * 3. Build generation prompt
 * 4. Call LLM with retry logic
 * 5. Parse and validate response
 * 6. Track tokens and cost
 * 7. Return scenarios + metadata
 *
 * Does NOT save to database by default - caller decides whether to persist.
 */
export async function generateScenarios(
  input: GenerationInput
): Promise<GenerationResult> {
  const startTime = Date.now()

  // 1. Validate input
  validateInput(input)

  // 2. Fetch agent context
  const agentContext = await fetchAgentContext(input.agentId)

  // 3. Fetch base scenario if provided
  let baseScenario: {
    name: string
    description: string
    personaDescription: string
    goal: string
    successCriteria: string
  } | undefined

  if (input.baseScenarioId) {
    const scenario = await db.query.scenarios.findFirst({
      where: eq(scenariosTable.id, input.baseScenarioId),
    })

    if (!scenario) {
      throw createError(
        'INVALID_INPUT',
        `Base scenario not found: ${input.baseScenarioId}`
      )
    }

    baseScenario = {
      name: scenario.name,
      description: scenario.description || '',
      personaDescription: scenario.personaDescription,
      goal: scenario.goal,
      successCriteria: scenario.successCriteria || '',
    }
  }

  // 4. Build generation prompt
  const prompt = buildGenerationPrompt({
    agentContext,
    scenarioType: input.scenarioType,
    complexity: input.complexity,
    count: input.count,
    baseScenario,
  })

  // 5. Call LLM with retry logic
  let result
  try {
    result = await retryWithBackoff(() =>
      generateText({
        model: getModelClient(judgeModel),
        prompt,
        temperature: 0.7, // Higher temperature for creativity
      })
    )
  } catch (error) {
    throw createError(
      'GENERATION_FAILED',
      `LLM generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      error
    )
  }

  // 6. Parse and validate response
  let generatedScenarios: GeneratedScenario[]
  try {
    generatedScenarios = parseGenerationResponse(result.text)
  } catch (error) {
    throw createError(
      'VALIDATION_FAILED',
      `Failed to parse LLM response: ${error instanceof Error ? error.message : 'Unknown error'}`,
      { responseText: result.text.slice(0, 500), error }
    )
  }

  // 7. Apply additional tags from input
  if (input.tags && input.tags.length > 0) {
    generatedScenarios = generatedScenarios.map(scenario => ({
      ...scenario,
      tags: [...new Set([...scenario.tags, ...input.tags!])], // Deduplicate tags
    }))
  }

  // 8. Track tokens and cost
  const tokensUsed = (result.usage?.inputTokens ?? 0) + (result.usage?.outputTokens ?? 0)
  const costCents = calculateCostCents(
    judgeModel,
    result.usage?.inputTokens ?? 0,
    result.usage?.outputTokens ?? 0
  )

  const durationMs = Date.now() - startTime

  // 9. Return result
  return {
    scenarios: generatedScenarios,
    metadata: {
      modelUsed: judgeModel,
      tokensUsed,
      costCents,
      durationMs,
      generatedCount: generatedScenarios.length,
      validCount: generatedScenarios.length, // Parser already filtered invalid ones
    },
  }
}

// ---------------------------------------------------------------------------
// Helper Functions
// ---------------------------------------------------------------------------

/**
 * Fetch agent context from database
 */
async function fetchAgentContext(agentId: string): Promise<AgentContext> {
  const agent = await db.query.agents.findFirst({
    where: eq(agents.id, agentId),
  })

  if (!agent) {
    throw createError('INVALID_INPUT', `Agent not found: ${agentId}`)
  }

  // Extract domain from agent name and system prompt
  const domain = extractDomain(agent.name, agent.systemPrompt, [])

  return {
    id: agent.id,
    name: agent.name,
    systemPrompt: agent.systemPrompt,
    domain,
    tags: [],
  }
}

/**
 * Extract domain hint from agent metadata
 */
function extractDomain(
  name: string,
  systemPrompt: string,
  tags: string[]
): string {
  const combined = `${name} ${systemPrompt} ${tags.join(' ')}`.toLowerCase()

  // Domain patterns sorted by keyword length (longest first) to avoid partial matches
  const domainPatterns: [string, string][] = [
    ['teknik destek', 'teknik destek'],
    ['müşteri hizmetleri', 'müşteri hizmetleri'],
    ['customer service', 'müşteri hizmetleri'],
    ['rezervasyon', 'seyahat rezervasyonu'],
    ['e-ticaret', 'e-ticaret'],
    ['ecommerce', 'e-ticaret'],
    ['sipariş', 'pizza siparişi'],
    ['siparis', 'pizza siparişi'],
    ['seyahat', 'seyahat rezervasyonu'],
    ['müşteri', 'müşteri hizmetleri'],
    ['musteri', 'müşteri hizmetleri'],
    ['travel', 'seyahat rezervasyonu'],
    ['booking', 'seyahat rezervasyonu'],
    ['pizza', 'pizza siparişi'],
    ['satış', 'satış'],
    ['satis', 'satış'],
    ['sales', 'satış'],
    ['tech', 'teknik destek'],
    ['support', 'müşteri hizmetleri'],
    ['customer', 'müşteri hizmetleri'],
  ]

  for (const [keyword, domain] of domainPatterns) {
    if (combined.includes(keyword)) {
      return domain
    }
  }

  // Fallback: use first word from agent name
  const firstWord = name.split(' ')[0]
  return firstWord.toLowerCase() || 'müşteri hizmetleri'
}

/**
 * Validate generation input
 */
function validateInput(input: GenerationInput): void {
  if (!input.agentId || input.agentId.trim().length === 0) {
    throw createError('INVALID_INPUT', 'Agent ID is required')
  }

  if (input.count < 1 || input.count > 20) {
    throw createError('INVALID_INPUT', 'Count must be between 1 and 20')
  }

  if (!['success', 'edge_case', 'error_handling', 'adversarial', 'mixed'].includes(input.scenarioType)) {
    throw createError('INVALID_INPUT', `Invalid scenario type: ${input.scenarioType}`)
  }

  if (!['easy', 'medium', 'hard', 'extreme'].includes(input.complexity)) {
    throw createError('INVALID_INPUT', `Invalid complexity: ${input.complexity}`)
  }
}

/**
 * Create typed error
 */
function createError(
  code: 'INVALID_INPUT' | 'GENERATION_FAILED' | 'VALIDATION_FAILED' | 'SAVE_FAILED',
  message: string,
  details?: unknown
): Error {
  const error = new Error(message) as Error & {
    code: string
    details?: unknown
  }
  error.code = code
  error.details = details
  return error
}

// ---------------------------------------------------------------------------
// Save Generated Scenarios to Database
// ---------------------------------------------------------------------------

/**
 * Save generated scenarios to the database.
 * Returns array of saved scenario IDs.
 *
 * This is separate from generation so callers can preview before saving.
 */
export async function saveGeneratedScenarios(
  scenarios: GeneratedScenario[]
): Promise<string[]> {
  if (scenarios.length === 0) {
    return []
  }

  try {
    // Prepare scenarios for database insertion
    const scenariosToInsert = scenarios.map(scenario => ({
      name: scenario.name,
      description: scenario.description,
      personaDescription: scenario.personaDescription,
      goal: scenario.goal,
      successCriteria: scenario.successCriteria,
      initialMessage: scenario.initialMessage || null,
      maxTurns: scenario.maxTurns,
      tags: scenario.tags,
      // Note: difficulty is stored in tags, not as a separate column
    }))

    // Insert all scenarios
    const inserted = await db.insert(scenariosTable).values(scenariosToInsert).returning()

    return inserted.map(s => s.id)
  } catch (error) {
    throw createError(
      'SAVE_FAILED',
      `Failed to save scenarios: ${error instanceof Error ? error.message : 'Unknown error'}`,
      error
    )
  }
}
