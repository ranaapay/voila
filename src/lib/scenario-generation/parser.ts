/**
 * AI Scenario Generation - Response Parser
 *
 * Parses LLM responses into structured scenario objects.
 * Handles markdown code fences, malformed JSON, and validation.
 */

import { createScenarioSchema } from '@/types'
import type { GeneratedScenario } from './types'
import { z } from 'zod'

// ---------------------------------------------------------------------------
// Parser
// ---------------------------------------------------------------------------

/**
 * Parse LLM-generated JSON response into GeneratedScenario array.
 *
 * Handles:
 * - Markdown code fences (```json ... ```)
 * - Both array and single object responses
 * - Partial validation (returns only valid scenarios, filters out invalid)
 * - Helpful error messages for debugging
 */
export function parseGenerationResponse(text: string): GeneratedScenario[] {
  // 1. Strip markdown code fences if present
  let cleaned = text.trim()
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/, '').replace(/\s*```$/, '')
  }

  // 2. Try to parse as JSON
  let parsed: unknown
  try {
    parsed = JSON.parse(cleaned)
  } catch (error) {
    // If JSON parsing fails, try to extract JSON from surrounding text
    const jsonMatch = cleaned.match(/\[[\s\S]*\]/)
    if (jsonMatch) {
      try {
        parsed = JSON.parse(jsonMatch[0])
      } catch {
        throw new Error(
          `Failed to parse JSON from LLM response. First 200 chars: ${cleaned.slice(0, 200)}`
        )
      }
    } else {
      throw new Error(
        `No valid JSON array found in LLM response. First 200 chars: ${cleaned.slice(0, 200)}`
      )
    }
  }

  // 3. Normalize to array (handle both array and single object)
  const scenarios = Array.isArray(parsed) ? parsed : [parsed]

  // 4. Validate and filter scenarios
  const validScenarios: GeneratedScenario[] = []
  const errors: string[] = []

  for (let i = 0; i < scenarios.length; i++) {
    const scenario = scenarios[i]

    try {
      // Validate against Zod schema (without adversarialCategory/difficulty)
      const validation = validateScenarioStructure(scenario)

      if (validation.success) {
        // Transform validated data to GeneratedScenario format
        const generatedScenario: GeneratedScenario = {
          name: String(scenario.name || '').trim(),
          description: String(scenario.description || '').trim(),
          personaDescription: String(scenario.personaDescription || '').trim(),
          goal: String(scenario.goal || '').trim(),
          successCriteria: String(scenario.successCriteria || '').trim(),
          initialMessage: scenario.initialMessage ? String(scenario.initialMessage).trim() : undefined,
          maxTurns: Number(scenario.maxTurns || 20),
          tags: Array.isArray(scenario.tags) ? scenario.tags.map(String) : [],
          difficulty: scenario.difficulty ? String(scenario.difficulty) : undefined,
        }

        validScenarios.push(generatedScenario)
      } else {
        errors.push(`Scenario ${i + 1}: ${validation.error}`)
      }
    } catch (error) {
      errors.push(`Scenario ${i + 1}: ${error instanceof Error ? error.message : 'Unknown validation error'}`)
    }
  }

  // 5. Return valid scenarios (or throw if none are valid)
  if (validScenarios.length === 0) {
    throw new Error(
      `All generated scenarios failed validation:\n${errors.join('\n')}\n\nOriginal response (first 500 chars): ${text.slice(0, 500)}`
    )
  }

  // Log warnings if some scenarios were filtered out
  if (errors.length > 0 && validScenarios.length > 0) {
    console.warn(
      `Filtered out ${errors.length} invalid scenario(s). Kept ${validScenarios.length} valid scenario(s).`
    )
    console.warn('Validation errors:', errors)
  }

  return validScenarios
}

// ---------------------------------------------------------------------------
// Validation Helpers
// ---------------------------------------------------------------------------

/**
 * Validate scenario structure against schema requirements.
 * Returns success/error without throwing.
 */
function validateScenarioStructure(scenario: unknown): { success: boolean; error?: string } {
  // Check if scenario is an object
  if (!scenario || typeof scenario !== 'object') {
    return { success: false, error: 'Not an object' }
  }

  const s = scenario as Record<string, unknown>

  // Check required fields
  const requiredFields = ['name', 'personaDescription', 'goal']
  for (const field of requiredFields) {
    if (!s[field] || typeof s[field] !== 'string' || (s[field] as string).trim().length === 0) {
      return { success: false, error: `Missing or empty required field: ${field}` }
    }
  }

  // Validate field types
  if (s.name && (typeof s.name !== 'string' || s.name.length > 100)) {
    return { success: false, error: 'Invalid name (must be string, max 100 chars)' }
  }

  if (s.description !== undefined && typeof s.description !== 'string') {
    return { success: false, error: 'Invalid description (must be string)' }
  }

  if (s.successCriteria !== undefined && typeof s.successCriteria !== 'string') {
    return { success: false, error: 'Invalid successCriteria (must be string)' }
  }

  if (s.initialMessage !== undefined && typeof s.initialMessage !== 'string') {
    return { success: false, error: 'Invalid initialMessage (must be string)' }
  }

  if (s.maxTurns !== undefined) {
    const maxTurns = Number(s.maxTurns)
    if (isNaN(maxTurns) || maxTurns < 1 || maxTurns > 100) {
      return { success: false, error: 'Invalid maxTurns (must be number 1-100)' }
    }
  }

  if (s.tags !== undefined && !Array.isArray(s.tags)) {
    return { success: false, error: 'Invalid tags (must be array)' }
  }

  // Check for placeholder text (common LLM mistake)
  const textFields = [s.name, s.description, s.personaDescription, s.goal, s.successCriteria]
  for (const field of textFields) {
    if (typeof field === 'string' && containsPlaceholder(field)) {
      return { success: false, error: `Contains placeholder text: "${field.slice(0, 50)}..."` }
    }
  }

  return { success: true }
}

/**
 * Check if text contains common placeholder patterns
 */
function containsPlaceholder(text: string): boolean {
  const placeholderPatterns = [
    /\[domain\]/i,
    /\{variable\}/i,
    /TODO/i,
    /\[your .+?\]/i,
    /\{your .+?\}/i,
    /<.+?>/,  // HTML-like tags like <domain>
    // Turkish
    /YAPILACAK/i,
    /\[sizin .+?\]/i,
    /\[buraya .+?\]/i,
    /\{sizin .+?\}/i,
  ]

  return placeholderPatterns.some(pattern => pattern.test(text))
}

// ---------------------------------------------------------------------------
// Quality Validation (Post-Processing)
// ---------------------------------------------------------------------------

/**
 * Additional quality checks after parsing.
 * These are warnings, not errors - scenarios are still usable.
 */
export function validateScenarioQuality(scenario: GeneratedScenario): {
  warnings: string[]
} {
  const warnings: string[] = []

  // Check persona description length
  if (scenario.personaDescription.length < 50) {
    warnings.push('Persona description is quite short (< 50 chars)')
  }

  // Check if goal is specific enough (avoid generic phrases)
  const genericGoalPhrases = [
    'get help', 'ask questions', 'find out', 'learn about',
    // Turkish
    'yardım almak', 'soru sormak', 'bilgi almak', 'öğrenmek',
  ]
  if (genericGoalPhrases.some(phrase => scenario.goal.toLowerCase().includes(phrase))) {
    warnings.push('Goal may be too generic - consider being more specific')
  }

  // Check if success criteria is measurable
  if (!scenario.successCriteria || scenario.successCriteria.length < 20) {
    warnings.push('Success criteria is very short or missing - should be detailed and measurable')
  }

  // Check tags
  if (scenario.tags.length === 0) {
    warnings.push('No tags provided - consider adding relevant keywords')
  }

  return { warnings }
}
