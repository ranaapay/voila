/**
 * AI Scenario Generation - Quality Validator
 *
 * Validates generated scenarios for quality beyond basic schema validation.
 * Checks for completeness, realism, and usability.
 */

import type { GeneratedScenario, ValidationResult } from './types'

// ---------------------------------------------------------------------------
// Validation Rules
// ---------------------------------------------------------------------------

const MIN_PERSONA_LENGTH = 50
const MIN_GOAL_LENGTH = 20
const MIN_SUCCESS_CRITERIA_LENGTH = 20
const MAX_GENERIC_GOAL_RATIO = 0.3 // Max 30% generic phrases in goal

// Common generic phrases that indicate low-quality goals
const GENERIC_GOAL_PHRASES = [
  'get help',
  'ask questions',
  'find out',
  'learn about',
  'talk to',
  'speak with',
  'get information',
  'find information',
  // Turkish
  'yardım almak',
  'soru sormak',
  'öğrenmek',
  'bilgi almak',
  'konuşmak',
  'bilgi edinmek',
  'iletişime geçmek',
  'danışmak',
]

// Placeholder patterns that should not appear in generated scenarios
const PLACEHOLDER_PATTERNS = [
  /\[domain\]/i,
  /\[agent\]/i,
  /\{variable\}/i,
  /\{.*?\}/,
  /TODO/i,
  /<.*?>/,
  /\[your .+?\]/i,
  /xxx+/i,
  // Turkish
  /YAPILACAK/i,
  /\[sizin .+?\]/i,
  /\[buraya .+?\]/i,
]

// ---------------------------------------------------------------------------
// Main Validator
// ---------------------------------------------------------------------------

/**
 * Validate a generated scenario for quality.
 *
 * Returns validation result with errors (critical) and warnings (non-critical).
 * - Errors: Scenario should not be used
 * - Warnings: Scenario is usable but could be improved
 */
export function validateGeneratedScenario(
  scenario: GeneratedScenario
): ValidationResult {
  const errors: string[] = []
  const warnings: string[] = []

  // 1. Required fields presence and length
  if (!scenario.name || scenario.name.trim().length === 0) {
    errors.push('Name is missing or empty')
  }

  if (!scenario.personaDescription || scenario.personaDescription.trim().length === 0) {
    errors.push('Persona description is missing or empty')
  }

  if (!scenario.goal || scenario.goal.trim().length === 0) {
    errors.push('Goal is missing or empty')
  }

  // 2. Persona description quality
  if (scenario.personaDescription && scenario.personaDescription.length < MIN_PERSONA_LENGTH) {
    warnings.push(`Persona description is short (${scenario.personaDescription.length} chars, recommended min: ${MIN_PERSONA_LENGTH})`)
  }

  if (scenario.personaDescription && isGenericPersona(scenario.personaDescription)) {
    warnings.push('Persona description is generic (e.g., "A customer who...")')
  }

  // 3. Goal specificity
  if (scenario.goal && scenario.goal.length < MIN_GOAL_LENGTH) {
    warnings.push(`Goal is short (${scenario.goal.length} chars, recommended min: ${MIN_GOAL_LENGTH})`)
  }

  if (scenario.goal && isGenericGoal(scenario.goal)) {
    warnings.push('Goal contains generic phrases - consider being more specific')
  }

  // 4. Success criteria quality
  if (!scenario.successCriteria || scenario.successCriteria.trim().length === 0) {
    warnings.push('Success criteria is missing - evaluation may be difficult')
  } else if (scenario.successCriteria.length < MIN_SUCCESS_CRITERIA_LENGTH) {
    warnings.push(`Success criteria is short (${scenario.successCriteria.length} chars, recommended min: ${MIN_SUCCESS_CRITERIA_LENGTH})`)
  }

  if (scenario.successCriteria && !isMeasurableSuccessCriteria(scenario.successCriteria)) {
    warnings.push('Success criteria may not be measurable by LLM judges')
  }

  // 5. Max turns appropriateness
  if (scenario.maxTurns < 5) {
    warnings.push('Max turns is very low (< 5) - conversation may be too short')
  } else if (scenario.maxTurns > 40) {
    warnings.push('Max turns is very high (> 40) - conversation may be unnecessarily long')
  }

  // 6. Tags presence
  if (!scenario.tags || scenario.tags.length === 0) {
    warnings.push('No tags provided - categorization and filtering will be limited')
  }

  // 7. Placeholder text detection
  const textFields = {
    name: scenario.name,
    description: scenario.description,
    personaDescription: scenario.personaDescription,
    goal: scenario.goal,
    successCriteria: scenario.successCriteria,
  }

  for (const [field, value] of Object.entries(textFields)) {
    if (value && containsPlaceholder(value)) {
      errors.push(`Field "${field}" contains placeholder text: "${value.slice(0, 50)}..."`)
    }
  }

  // 8. Return validation result
  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  }
}

/**
 * Validate multiple scenarios and return aggregate results.
 */
export function validateScenarioBatch(
  scenarios: GeneratedScenario[]
): {
  valid: GeneratedScenario[]
  invalid: Array<{ scenario: GeneratedScenario; errors: string[] }>
  allWarnings: string[]
} {
  const valid: GeneratedScenario[] = []
  const invalid: Array<{ scenario: GeneratedScenario; errors: string[] }> = []
  const allWarnings: string[] = []

  for (const scenario of scenarios) {
    const result = validateGeneratedScenario(scenario)

    if (result.isValid) {
      valid.push(scenario)
      allWarnings.push(...result.warnings.map(w => `[${scenario.name}] ${w}`))
    } else {
      invalid.push({
        scenario,
        errors: result.errors,
      })
    }
  }

  return { valid, invalid, allWarnings }
}

// ---------------------------------------------------------------------------
// Helper Functions
// ---------------------------------------------------------------------------

/**
 * Check if persona description is generic (e.g., "A customer who...")
 */
function isGenericPersona(persona: string): boolean {
  const genericPatterns = [
    /^a customer who/i,
    /^a user who/i,
    /^a person who/i,
    /^someone who/i,
    // Turkish
    /^bir müşteri/i,
    /^bir kullanıcı/i,
    /^bir kişi/i,
    /^biri(si)?\s/i,
    /^bir arayan/i,
  ]

  return genericPatterns.some(pattern => pattern.test(persona.trim()))
}

/**
 * Check if goal contains too many generic phrases
 */
function isGenericGoal(goal: string): boolean {
  const lowerGoal = goal.toLowerCase()
  const matchCount = GENERIC_GOAL_PHRASES.filter(phrase =>
    lowerGoal.includes(phrase)
  ).length

  // If more than 30% of the goal is generic phrases, flag it
  const ratio = matchCount / GENERIC_GOAL_PHRASES.length
  return ratio > MAX_GENERIC_GOAL_RATIO
}

/**
 * Check if success criteria is measurable by an LLM judge
 */
function isMeasurableSuccessCriteria(criteria: string): boolean {
  // Success criteria should contain specific, observable actions
  const measurableKeywords = [
    'confirm',
    'provide',
    'explain',
    'offer',
    'suggest',
    'acknowledge',
    'apologize',
    'arrange',
    'complete',
    'resolve',
    'verify',
    // Turkish
    'onaylar',
    'sağlar',
    'açıklar',
    'önerir',
    'kabul eder',
    'özür diler',
    'tamamlar',
    'çözer',
    'doğrular',
    'bildirir',
    'yönlendirir',
  ]

  const lowerCriteria = criteria.toLowerCase()
  return measurableKeywords.some(keyword => lowerCriteria.includes(keyword))
}

/**
 * Check if text contains placeholder patterns
 */
function containsPlaceholder(text: string): boolean {
  return PLACEHOLDER_PATTERNS.some(pattern => pattern.test(text))
}
