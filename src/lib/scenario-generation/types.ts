/**
 * AI Scenario Generation - TypeScript Types
 *
 * Type definitions for AI-powered test scenario generation.
 */

// Scenario types that can be generated
export type ScenarioType =
  | 'success'         // Happy path scenarios (agent completes task successfully)
  | 'edge_case'       // Unusual inputs, boundary conditions
  | 'error_handling'  // Errors the agent should gracefully handle
  | 'adversarial'     // Hostile user behavior (low-difficulty adversarial tests)
  | 'mixed'           // Mix of all types

// Complexity levels
export type ComplexityLevel = 'easy' | 'medium' | 'hard' | 'extreme'

// ---------------------------------------------------------------------------
// Generation Input
// ---------------------------------------------------------------------------

export interface GenerationInput {
  agentId: string              // Required: which agent to generate scenarios for
  scenarioType: ScenarioType   // Type of scenarios to generate
  complexity: ComplexityLevel  // Difficulty level
  count: number                // How many scenarios to generate (1-20)
  baseScenarioId?: string      // Optional: generate variants of existing scenario
  tags?: string[]              // Optional: additional tags to apply
}

// Agent context used for generation
export interface AgentContext {
  id: string
  name: string
  systemPrompt: string
  domain: string  // e.g., "pizza ordering", "tech support", "travel booking"
  tags: string[]  // Existing agent tags for domain hints
}

// Prompt input for generation
export interface GenerationPromptInput {
  agentContext: AgentContext
  scenarioType: ScenarioType
  complexity: ComplexityLevel
  count: number
  baseScenario?: {
    name: string
    description: string
    personaDescription: string
    goal: string
    successCriteria: string
  }
}

// ---------------------------------------------------------------------------
// Generation Output
// ---------------------------------------------------------------------------

// Single generated scenario (matches DB schema + validation)
export interface GeneratedScenario {
  name: string                 // Short scenario title
  description: string          // Brief summary
  personaDescription: string   // Full persona for the caller
  goal: string                 // What the caller is trying to achieve
  successCriteria: string      // How the agent should respond to pass
  initialMessage?: string      // Optional opening line
  maxTurns: number             // Max conversation turns
  tags: string[]               // Categorization tags
  difficulty?: string          // Optional difficulty level
}

// Generation result with metadata
export interface GenerationResult {
  scenarios: GeneratedScenario[]  // Array of generated scenarios
  metadata: GenerationMetadata    // Generation details
}

// Metadata about the generation process
export interface GenerationMetadata {
  modelUsed: string        // Which LLM model was used
  tokensUsed: number       // Total tokens consumed
  costCents: number        // Cost in cents
  durationMs: number       // Generation time in milliseconds
  generatedCount: number   // How many scenarios were generated
  validCount: number       // How many passed validation
  filteredCount?: number   // How many were filtered for diversity
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

export interface ValidationResult {
  isValid: boolean        // Overall validation status
  errors: string[]        // Critical errors (scenario is invalid)
  warnings: string[]      // Non-critical issues (scenario is usable)
}

// ---------------------------------------------------------------------------
// API Types
// ---------------------------------------------------------------------------

// GET /api/generation/generate metadata response
export interface GenerationMetadataResponse {
  availableDomains: string[]       // Example domains
  scenarioTypes: ScenarioType[]    // Available scenario types
  complexityLevels: ComplexityLevel[] // Available complexity levels
  defaultModel: string             // Model used for generation
  estimatedCost: {
    perScenario: number            // Cost per scenario in cents
    per5Scenarios: number          // Cost for batch of 5 in cents
  }
}

// POST /api/generation/generate request
export interface GenerateScenarioRequest {
  agentId: string
  scenarioType: ScenarioType
  complexity?: ComplexityLevel  // defaults to 'medium'
  count?: number                // defaults to 5, max 20
  baseScenarioId?: string
  tags?: string[]
  autoSave?: boolean            // defaults to false
}

// POST /api/generation/generate response
export interface GenerateScenarioResponse {
  scenarios: GeneratedScenario[]
  savedScenarioIds?: string[]  // Present if autoSave=true
  metadata: GenerationMetadata
}

// ---------------------------------------------------------------------------
// Error Types
// ---------------------------------------------------------------------------

export class ScenarioGenerationError extends Error {
  constructor(
    message: string,
    public code: 'INVALID_INPUT' | 'GENERATION_FAILED' | 'VALIDATION_FAILED' | 'SAVE_FAILED',
    public details?: unknown
  ) {
    super(message)
    this.name = 'ScenarioGenerationError'
  }
}
