/**
 * AI Scenario Generation API Endpoint
 *
 * GET  /api/generation/generate - Get metadata (available options, cost estimates)
 * POST /api/generation/generate - Generate scenarios
 */

import { NextRequest, NextResponse } from 'next/server'
import { generateScenarios, saveGeneratedScenarios } from '@/lib/scenario-generation/generator'
import { validateScenarioBatch } from '@/lib/scenario-generation/validator'
import { ensureDiversity } from '@/lib/scenario-generation/diversity'
import { judgeModel, models } from '@/lib/llm/models'
import type {
  GenerateScenarioRequest,
  GenerateScenarioResponse,
  GenerationMetadataResponse,
  ScenarioType,
  ComplexityLevel,
} from '@/lib/scenario-generation/types'

// ---------------------------------------------------------------------------
// GET - Metadata
// ---------------------------------------------------------------------------

export async function GET() {
  try {
    const model = models[judgeModel]

    // Estimate cost per scenario (conservative estimate)
    const avgInputTokens = 1200 // Prompt with context
    const avgOutputTokens = 500 // Single scenario JSON
    const perScenarioCost = (
      (avgInputTokens / 1000) * model.inputCostPer1kTokens +
      (avgOutputTokens / 1000) * model.outputCostPer1kTokens
    ) * 100 // Convert to cents

    // Batch of 5 is more efficient (shared prompt)
    const batchInputTokens = 1200
    const batchOutputTokens = 2500 // 5 scenarios
    const per5ScenariosCost = (
      (batchInputTokens / 1000) * model.inputCostPer1kTokens +
      (batchOutputTokens / 1000) * model.outputCostPer1kTokens
    ) * 100

    const metadata: GenerationMetadataResponse = {
      availableDomains: [
        'pizza ordering',
        'technical support',
        'travel booking',
        'customer service',
        'sales',
        'e-commerce',
      ],
      scenarioTypes: ['success', 'edge_case', 'error_handling', 'adversarial', 'mixed'],
      complexityLevels: ['easy', 'medium', 'hard', 'extreme'],
      defaultModel: judgeModel,
      estimatedCost: {
        perScenario: Math.round(perScenarioCost * 100) / 100,
        per5Scenarios: Math.round(per5ScenariosCost * 100) / 100,
      },
    }

    return NextResponse.json(metadata)
  } catch (error) {
    console.error('Error fetching generation metadata:', error)
    return NextResponse.json(
      { error: 'Failed to fetch metadata' },
      { status: 500 }
    )
  }
}

// ---------------------------------------------------------------------------
// POST - Generate Scenarios
// ---------------------------------------------------------------------------

export async function POST(request: NextRequest) {
  try {
    // 1. Parse and validate request
    const body: GenerateScenarioRequest = await request.json()

    const {
      agentId,
      scenarioType,
      complexity = 'medium',
      count = 5,
      baseScenarioId,
      tags = [],
      autoSave = false,
    } = body

    if (!agentId) {
      return NextResponse.json(
        { error: 'agentId is required' },
        { status: 400 }
      )
    }

    if (!scenarioType) {
      return NextResponse.json(
        { error: 'scenarioType is required' },
        { status: 400 }
      )
    }

    if (count < 1 || count > 20) {
      return NextResponse.json(
        { error: 'count must be between 1 and 20' },
        { status: 400 }
      )
    }

    // 2. Generate scenarios
    const result = await generateScenarios({
      agentId,
      scenarioType: scenarioType as ScenarioType,
      complexity: complexity as ComplexityLevel,
      count,
      baseScenarioId,
      tags,
    })

    // 3. Validate quality
    const validation = validateScenarioBatch(result.scenarios)

    if (validation.invalid.length > 0) {
      console.warn('Some generated scenarios failed quality validation:')
      validation.invalid.forEach(({ scenario, errors }) => {
        console.warn(`  - ${scenario.name}:`, errors)
      })
    }

    if (validation.valid.length === 0) {
      return NextResponse.json(
        {
          error: 'All generated scenarios failed quality validation',
          details: validation.invalid.map(({ scenario, errors }) => ({
            name: scenario.name,
            errors,
          })),
        },
        { status: 500 }
      )
    }

    // 4. Ensure diversity
    const diverseScenarios = ensureDiversity(validation.valid, {
      similarityThreshold: 0.7,
      minScenarios: Math.min(count, validation.valid.length),
    })

    // 5. Save to database if requested
    let savedScenarioIds: string[] | undefined

    if (autoSave) {
      savedScenarioIds = await saveGeneratedScenarios(diverseScenarios, agentId)
    }

    // 6. Update metadata
    const updatedMetadata = {
      ...result.metadata,
      validCount: validation.valid.length,
      filteredCount: validation.valid.length - diverseScenarios.length,
    }

    // 7. Return response
    const response: GenerateScenarioResponse = {
      scenarios: diverseScenarios,
      savedScenarioIds,
      metadata: updatedMetadata,
    }

    return NextResponse.json(response)
  } catch (error) {
    console.error('Error generating scenarios:', error)

    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    const errorDetails = (error as { code?: string; details?: unknown }).code
      ? { code: (error as { code: string }).code, details: (error as { details?: unknown }).details }
      : undefined

    return NextResponse.json(
      {
        error: 'Failed to generate scenarios',
        message: errorMessage,
        ...errorDetails,
      },
      { status: 500 }
    )
  }
}
