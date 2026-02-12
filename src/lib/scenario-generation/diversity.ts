/**
 * AI Scenario Generation - Diversity Checker
 *
 * Ensures generated scenarios are sufficiently different from each other.
 * Filters out near-duplicates to maintain variety.
 */

import type { GeneratedScenario } from './types'

// ---------------------------------------------------------------------------
// Diversity Checking
// ---------------------------------------------------------------------------

/**
 * Ensure diversity among generated scenarios.
 *
 * Process:
 * 1. Calculate pairwise similarity scores
 * 2. Remove scenarios that are too similar to others
 * 3. Prioritize keeping earlier scenarios (assumed to be higher quality)
 *
 * Returns filtered list with duplicates removed.
 */
export function ensureDiversity(
  scenarios: GeneratedScenario[],
  options: {
    similarityThreshold?: number  // 0-1, higher = more strict (default 0.7)
    minScenarios?: number         // Minimum to keep even if similar (default 1)
  } = {}
): GeneratedScenario[] {
  const {
    similarityThreshold = 0.7,
    minScenarios = 1,
  } = options

  if (scenarios.length <= minScenarios) {
    return scenarios
  }

  const kept: GeneratedScenario[] = []
  const removed: Array<{ scenario: GeneratedScenario; reason: string }> = []

  for (let i = 0; i < scenarios.length; i++) {
    const current = scenarios[i]

    // Check similarity against all kept scenarios
    let isSimilar = false
    let similarTo: string | null = null

    for (const existing of kept) {
      const similarity = calculateSimilarity(current, existing)

      if (similarity >= similarityThreshold) {
        isSimilar = true
        similarTo = existing.name
        break
      }
    }

    if (!isSimilar) {
      kept.push(current)
    } else {
      removed.push({
        scenario: current,
        reason: `Too similar to "${similarTo}" (${Math.round(similarityThreshold * 100)}% threshold)`,
      })
    }
  }

  // Log removed scenarios if any
  if (removed.length > 0) {
    console.log(`Diversity filter removed ${removed.length} similar scenario(s):`)
    removed.forEach(r => console.log(`  - ${r.scenario.name}: ${r.reason}`))
  }

  // Ensure minimum count
  if (kept.length < minScenarios) {
    console.warn(
      `Diversity filter kept only ${kept.length} scenarios (below minimum ${minScenarios}). Consider lowering threshold.`
    )
  }

  return kept
}

/**
 * Calculate similarity between two scenarios.
 * Returns score from 0 (completely different) to 1 (identical).
 *
 * Compares:
 * - Persona descriptions
 * - Goals
 * - Initial messages
 * - Tags overlap
 */
function calculateSimilarity(
  a: GeneratedScenario,
  b: GeneratedScenario
): number {
  // 1. Persona similarity (40% weight)
  const personaSimilarity = textSimilarity(
    a.personaDescription.toLowerCase(),
    b.personaDescription.toLowerCase()
  )

  // 2. Goal similarity (40% weight)
  const goalSimilarity = textSimilarity(
    a.goal.toLowerCase(),
    b.goal.toLowerCase()
  )

  // 3. Initial message similarity (10% weight)
  const messageSimilarity = a.initialMessage && b.initialMessage
    ? textSimilarity(a.initialMessage.toLowerCase(), b.initialMessage.toLowerCase())
    : 0

  // 4. Tag overlap (10% weight)
  const tagSimilarity = calculateTagOverlap(a.tags, b.tags)

  // Weighted average
  const totalSimilarity =
    personaSimilarity * 0.4 +
    goalSimilarity * 0.4 +
    messageSimilarity * 0.1 +
    tagSimilarity * 0.1

  return totalSimilarity
}

/**
 * Calculate text similarity using simple word overlap.
 * Returns score from 0 to 1.
 */
function textSimilarity(text1: string, text2: string): number {
  // Tokenize into words
  const words1 = new Set(tokenize(text1))
  const words2 = new Set(tokenize(text2))

  if (words1.size === 0 || words2.size === 0) {
    return 0
  }

  // Calculate Jaccard similarity (intersection / union)
  const intersection = new Set([...words1].filter(w => words2.has(w)))
  const union = new Set([...words1, ...words2])

  return intersection.size / union.size
}

/**
 * Calculate tag overlap (Jaccard similarity).
 * Returns score from 0 to 1.
 */
function calculateTagOverlap(tags1: string[], tags2: string[]): number {
  if (tags1.length === 0 || tags2.length === 0) {
    return 0
  }

  const set1 = new Set(tags1.map(t => t.toLowerCase()))
  const set2 = new Set(tags2.map(t => t.toLowerCase()))

  const intersection = new Set([...set1].filter(t => set2.has(t)))
  const union = new Set([...set1, ...set2])

  return intersection.size / union.size
}

/**
 * Tokenize text into words (simple whitespace + punctuation split)
 */
function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ') // Replace punctuation with spaces (Unicode-aware for Turkish chars)
    .split(/\s+/)
    .filter(word => word.length > 2) // Ignore very short words (a, is, to, etc.)
}

// ---------------------------------------------------------------------------
// Diversity Analysis
// ---------------------------------------------------------------------------

/**
 * Analyze diversity of a scenario set without filtering.
 * Returns statistics about similarity distribution.
 */
export function analyzeDiversity(scenarios: GeneratedScenario[]): {
  totalScenarios: number
  averageSimilarity: number
  maxSimilarity: number
  pairwiseSimilarities: Array<{
    scenario1: string
    scenario2: string
    similarity: number
  }>
} {
  if (scenarios.length < 2) {
    return {
      totalScenarios: scenarios.length,
      averageSimilarity: 0,
      maxSimilarity: 0,
      pairwiseSimilarities: [],
    }
  }

  const pairwiseSimilarities: Array<{
    scenario1: string
    scenario2: string
    similarity: number
  }> = []

  // Calculate all pairwise similarities
  for (let i = 0; i < scenarios.length; i++) {
    for (let j = i + 1; j < scenarios.length; j++) {
      const similarity = calculateSimilarity(scenarios[i], scenarios[j])
      pairwiseSimilarities.push({
        scenario1: scenarios[i].name,
        scenario2: scenarios[j].name,
        similarity,
      })
    }
  }

  // Calculate statistics
  const averageSimilarity =
    pairwiseSimilarities.reduce((sum, p) => sum + p.similarity, 0) / pairwiseSimilarities.length

  const maxSimilarity = Math.max(...pairwiseSimilarities.map(p => p.similarity))

  return {
    totalScenarios: scenarios.length,
    averageSimilarity: Math.round(averageSimilarity * 100) / 100,
    maxSimilarity: Math.round(maxSimilarity * 100) / 100,
    pairwiseSimilarities: pairwiseSimilarities
      .sort((a, b) => b.similarity - a.similarity) // Sort by similarity descending
      .slice(0, 10), // Return top 10 most similar pairs
  }
}
