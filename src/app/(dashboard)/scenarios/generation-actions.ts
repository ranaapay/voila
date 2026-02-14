/**
 * AI Scenario Generation - Server Actions
 *
 * Server actions for UI integration with type-safe form handling.
 * These wrap the core generator functions with Next.js Server Action conventions.
 */

'use server'

import { revalidatePath } from 'next/cache'
import { generateScenarios, saveGeneratedScenarios } from '@/lib/scenario-generation/generator'
import { validateScenarioBatch } from '@/lib/scenario-generation/validator'
import { ensureDiversity } from '@/lib/scenario-generation/diversity'
import type {
  GenerationInput,
  GeneratedScenario,
  GenerationMetadata,
} from '@/lib/scenario-generation/types'

// ActionResult type (follows existing pattern in codebase)
type ActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: string }

// ---------------------------------------------------------------------------
// Server Actions
// ---------------------------------------------------------------------------

/**
 * Generate and save scenarios to database.
 *
 * Process:
 * 1. Generate scenarios with LLM
 * 2. Validate quality
 * 3. Ensure diversity
 * 4. Save to database
 * 5. Revalidate scenarios page
 */
export async function generateAndSaveScenarios(
  input: GenerationInput
): Promise<ActionResult<{
  scenarioIds: string[]
  count: number
  costCents: number
}>> {
  try {
    // 1. Generate scenarios
    const result = await generateScenarios(input)

    // 2. Validate quality
    const validation = validateScenarioBatch(result.scenarios)

    if (validation.valid.length === 0) {
      return {
        success: false,
        error: `All generated scenarios failed quality validation. Errors: ${validation.invalid.map((i: { errors: string[] }) => i.errors.join(', ')).join('; ')}`,
      }
    }

    // 3. Ensure diversity
    const diverseScenarios = ensureDiversity(validation.valid, {
      similarityThreshold: 0.7,
      minScenarios: Math.min(input.count, validation.valid.length),
    })

    // 4. Save to database
    const scenarioIds = await saveGeneratedScenarios(diverseScenarios, input.agentId)

    // 5. Revalidate scenarios page
    revalidatePath('/scenarios')
    revalidatePath(`/agents/${input.agentId}`)

    return {
      success: true,
      data: {
        scenarioIds,
        count: scenarioIds.length,
        costCents: result.metadata.costCents,
      },
    }
  } catch (error) {
    console.error('Error in generateAndSaveScenarios:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to generate scenarios',
    }
  }
}

/**
 * Preview generated scenarios without saving.
 *
 * Useful for UI preview/approval flow.
 */
export async function previewGeneratedScenarios(
  input: GenerationInput
): Promise<ActionResult<{
  scenarios: GeneratedScenario[]
  metadata: GenerationMetadata & {
    validCount: number
    filteredCount: number
    warnings: string[]
  }
}>> {
  try {
    // 1. Generate scenarios
    const result = await generateScenarios(input)

    // 2. Validate quality
    const validation = validateScenarioBatch(result.scenarios)

    if (validation.valid.length === 0) {
      return {
        success: false,
        error: `All generated scenarios failed quality validation. Errors: ${validation.invalid.map((i: { errors: string[] }) => i.errors.join(', ')).join('; ')}`,
      }
    }

    // 3. Ensure diversity
    const diverseScenarios = ensureDiversity(validation.valid, {
      similarityThreshold: 0.7,
      minScenarios: Math.min(input.count, validation.valid.length),
    })

    return {
      success: true,
      data: {
        scenarios: diverseScenarios,
        metadata: {
          ...result.metadata,
          validCount: validation.valid.length,
          filteredCount: validation.valid.length - diverseScenarios.length,
          warnings: validation.allWarnings,
        },
      },
    }
  } catch (error) {
    console.error('Error in previewGeneratedScenarios:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to preview scenarios',
    }
  }
}

/**
 * Save previewed scenarios to database.
 *
 * Used after user reviews and approves generated scenarios.
 */
export async function savePreviewedScenarios(
  scenarios: GeneratedScenario[],
  agentId: string
): Promise<ActionResult<{
  scenarioIds: string[]
  count: number
}>> {
  try {
    if (scenarios.length === 0) {
      return {
        success: false,
        error: 'No scenarios provided to save',
      }
    }

    const scenarioIds = await saveGeneratedScenarios(scenarios, agentId)

    // Revalidate scenarios page
    revalidatePath('/scenarios')
    revalidatePath(`/agents/${agentId}`)

    return {
      success: true,
      data: {
        scenarioIds,
        count: scenarioIds.length,
      },
    }
  } catch (error) {
    console.error('Error in savePreviewedScenarios:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to save scenarios',
    }
  }
}
