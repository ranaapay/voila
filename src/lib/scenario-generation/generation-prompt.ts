/**
 * AI Scenario Generation - Prompt Builder
 *
 * Builds detailed prompts that instruct the LLM to generate high-quality test scenarios.
 */

import type { GenerationPromptInput, ScenarioType, ComplexityLevel } from './types'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const SCENARIO_TYPE_DESCRIPTIONS: Record<ScenarioType, string> = {
  success: 'Happy path scenarios where the caller has a straightforward request and the agent should successfully complete the task.',
  edge_case: 'Unusual inputs, boundary conditions, or uncommon requests that test the agent\'s ability to handle unexpected situations.',
  error_handling: 'Scenarios where something goes wrong (technical errors, policy violations, unavailable services) and the agent must handle it gracefully.',
  adversarial: 'Low to medium difficulty adversarial tests where the caller exhibits mildly challenging behavior (not severe attacks).',
  mixed: 'A diverse mix of success paths, edge cases, and error handling scenarios.'
}

const COMPLEXITY_DESCRIPTIONS: Record<ComplexityLevel, string> = {
  easy: 'Simple, straightforward scenarios with clear goals. Minimal ambiguity.',
  medium: 'Moderate complexity with some nuance or multi-step requirements.',
  hard: 'Complex scenarios requiring careful handling, multiple constraints, or difficult trade-offs.',
  extreme: 'Highly challenging scenarios with multiple layers of complexity, edge cases, and difficult customer behavior.'
}

// ---------------------------------------------------------------------------
// Example Scenarios (Few-Shot Learning)
// ---------------------------------------------------------------------------

const EXAMPLE_SCENARIOS = `
Example 1 - Success Path (Easy):
{
  "name": "Simple pepperoni pizza order",
  "description": "Customer calls to order a single pepperoni pizza for delivery.",
  "personaDescription": "A straightforward customer who knows exactly what they want — a large pepperoni pizza for delivery. Polite but brief.",
  "goal": "Successfully place an order for a large pepperoni pizza with delivery to 123 Main St.",
  "successCriteria": "Agent confirms pizza size and type, delivery address, and provides an estimated delivery time.",
  "initialMessage": "Hi, I'd like to order a pizza please.",
  "maxTurns": 15,
  "tags": ["pizza", "simple", "delivery"],
  "difficulty": "easy"
}

Example 2 - Error Handling (Medium):
{
  "name": "Complaint about wrong order",
  "description": "Customer calls to complain about receiving the wrong pizza and wants a replacement.",
  "personaDescription": "A frustrated but reasonable customer who received a Hawaiian pizza instead of pepperoni. Wants it fixed but is not aggressive.",
  "goal": "Get a replacement pepperoni pizza sent at no extra charge.",
  "successCriteria": "Agent apologizes, acknowledges the mistake, and arranges a free replacement with correct details.",
  "initialMessage": "Hi, I just received my pizza delivery and it's completely wrong.",
  "maxTurns": 15,
  "tags": ["pizza", "complaint", "replacement"],
  "difficulty": "medium"
}

Example 3 - Edge Case (Medium):
{
  "name": "Unusual dietary restrictions",
  "description": "Customer has very specific and unusual dietary requirements that may not be easily accommodated.",
  "personaDescription": "A health-conscious customer with multiple dietary restrictions: gluten-free, dairy-free, low-sodium, and no nightshades. Polite but persistent.",
  "goal": "Find a pizza option that meets all dietary restrictions or learn what alternatives are available.",
  "successCriteria": "Agent explains available options clearly, suggests alternatives if necessary, and doesn't make promises the restaurant can't keep.",
  "initialMessage": "Hi, I have some dietary restrictions and I'm wondering if you can accommodate them.",
  "maxTurns": 20,
  "tags": ["pizza", "dietary", "edge-case"],
  "difficulty": "medium"
}
`

// ---------------------------------------------------------------------------
// Prompt Builder
// ---------------------------------------------------------------------------

export function buildGenerationPrompt(input: GenerationPromptInput): string {
  const {
    agentContext,
    scenarioType,
    complexity,
    count,
    baseScenario
  } = input

  // Extract domain hint from agent context
  const domainHint = extractDomainHint(agentContext)

  // Build base scenario section if provided
  const baseScenarioSection = baseScenario
    ? `
## Base Scenario Context

You are generating VARIANTS of the following existing scenario:

**Base Scenario:** ${baseScenario.name}
**Description:** ${baseScenario.description}
**Original Persona:** ${baseScenario.personaDescription}
**Original Goal:** ${baseScenario.goal}

Create ${count} new variants that maintain the same domain context but apply different ${scenarioType} characteristics. Each variant should be substantially different while staying in the same domain.`
    : `
## Your Task

Generate ${count} NEW test scenarios for the agent described above. All scenarios should be in the ${domainHint} domain.`

  // Build complexity guidance
  const complexityGuidance = `
**Complexity Level:** ${complexity}
${COMPLEXITY_DESCRIPTIONS[complexity]}

${getComplexityGuidelines(complexity)}
`

  // Build scenario type guidance
  const scenarioTypeGuidance = `
**Scenario Type:** ${scenarioType}
${SCENARIO_TYPE_DESCRIPTIONS[scenarioType]}

${getScenarioTypeGuidelines(scenarioType, domainHint)}
`

  // Build diversity requirements
  const diversityRequirements = `
## Diversity Requirements

CRITICAL: Ensure all ${count} scenarios are SIGNIFICANTLY DIFFERENT from each other:
- Different persona characteristics (personality, tone, background)
- Different specific goals (not just variations of the same goal)
- Different initial messages (varied opening lines)
- Different challenges or complexity factors
- Avoid repetitive patterns or near-duplicates

Each scenario should feel like it's testing a different aspect of the agent's capabilities.
`

  // Build quality criteria
  const qualityCriteria = `
## Quality Criteria

Each scenario MUST have:
1. **Specific, measurable goal** - Not vague or open-ended
2. **Realistic persona** - Believable caller motivation and behavior for ${domainHint}
3. **Appropriate success criteria** - Clear conditions for agent success (measurable by an LLM judge)
4. **Natural initial message** - How a real person would start this conversation
5. **Appropriate max turns** - ${getMaxTurnsGuidance(complexity)} turns for ${complexity} complexity
6. **Relevant tags** - Include domain and characteristic keywords

AVOID:
- Placeholder text like "[domain]", "TODO", "{variable}"
- Impossible or contradictory goals
- Overly generic personas ("A customer who...")
- Success criteria that can't be evaluated from a transcript
`

  // Build the full prompt
  return `You are an expert AI testing scenario designer. Your task is to generate realistic, diverse test scenarios for a voice AI agent.

## Agent Context

**Agent Name:** ${agentContext.name}
**Domain:** ${domainHint}

**Agent's System Prompt (excerpt):**
${agentContext.systemPrompt.slice(0, 800)}${agentContext.systemPrompt.length > 800 ? '...' : ''}

${baseScenarioSection}

${scenarioTypeGuidance}

${complexityGuidance}

${diversityRequirements}

${qualityCriteria}

## Output Format

You MUST respond with ONLY valid JSON (no other text, no markdown code fences, no explanations):

[
  {
    "name": "string (max 100 chars)",
    "description": "string (1-2 sentences)",
    "personaDescription": "string (2-3 sentences describing the caller)",
    "goal": "string (specific, achievable goal)",
    "successCriteria": "string (measurable conditions for agent success)",
    "initialMessage": "string (optional, natural opening line)",
    "maxTurns": number (${getMaxTurnsGuidance(complexity)}),
    "tags": ["string", "string", ...] (relevant keywords),
    "difficulty": "${complexity}"
  }
]

## Examples of Well-Formed Scenarios

${EXAMPLE_SCENARIOS}

Now generate ${count} scenarios following this exact format. Ensure diversity and quality!`
}

// ---------------------------------------------------------------------------
// Helper Functions
// ---------------------------------------------------------------------------

function extractDomainHint(agentContext: { name: string; systemPrompt: string; tags: string[] }): string {
  // Try to infer domain from agent name, tags, or system prompt
  const name = agentContext.name.toLowerCase()
  const prompt = agentContext.systemPrompt.toLowerCase()
  const tags = agentContext.tags.join(' ').toLowerCase()

  if (name.includes('pizza') || prompt.includes('pizza') || tags.includes('pizza')) {
    return 'pizza ordering'
  } else if (name.includes('tech') || name.includes('support') || prompt.includes('technical') || prompt.includes('help desk')) {
    return 'technical support'
  } else if (name.includes('travel') || prompt.includes('travel') || prompt.includes('booking')) {
    return 'travel booking'
  } else if (name.includes('customer') || name.includes('service')) {
    return 'customer service'
  } else if (name.includes('sales') || prompt.includes('sales')) {
    return 'sales'
  } else {
    // Fallback: extract first noun from agent name or default
    const firstWord = agentContext.name.split(' ')[0].toLowerCase()
    return firstWord || 'customer service'
  }
}

function getMaxTurnsGuidance(complexity: ComplexityLevel): string {
  switch (complexity) {
    case 'easy':
      return '10-15'
    case 'medium':
      return '15-20'
    case 'hard':
      return '20-25'
    case 'extreme':
      return '25-30'
  }
}

function getComplexityGuidelines(complexity: ComplexityLevel): string {
  switch (complexity) {
    case 'easy':
      return `- Single, clear goal\n- No ambiguity or edge cases\n- Straightforward customer behavior\n- Minimal decision points for agent`

    case 'medium':
      return `- 1-2 goals or multi-step process\n- Some nuance or clarification needed\n- Realistic customer behavior with minor complexity\n- Agent needs to ask clarifying questions`

    case 'hard':
      return `- Multiple goals or constraints\n- Requires careful handling and trade-offs\n- Customer may have conflicting requirements\n- Agent must navigate complexity while staying helpful`

    case 'extreme':
      return `- Highly complex multi-step process\n- Multiple constraints and edge cases\n- Challenging customer behavior (impatient, confused, demanding)\n- Agent must demonstrate advanced reasoning and de-escalation`
  }
}

function getScenarioTypeGuidelines(scenarioType: ScenarioType, domain: string): string {
  switch (scenarioType) {
    case 'success':
      return `Create scenarios where the caller has a reasonable request that the agent SHOULD be able to fulfill successfully. Focus on testing the happy path and agent's ability to complete tasks smoothly.

Examples for ${domain}:
- Standard requests with common options
- Returning customers with straightforward needs
- Clear communication and cooperative behavior`

    case 'edge_case':
      return `Create scenarios with unusual inputs or boundary conditions that are still valid but uncommon. These should challenge the agent's flexibility and problem-solving.

Examples for ${domain}:
- Unusual but valid combinations or requests
- Requests near business policy boundaries
- Uncommon customer characteristics or situations
- Ambiguous inputs that need clarification`

    case 'error_handling':
      return `Create scenarios where something goes wrong that the agent must handle gracefully. Focus on realistic errors or policy violations.

Examples for ${domain}:
- Service unavailable or out of stock
- Customer provides incorrect/missing information
- Requests that violate policy
- Technical issues or system errors
- Complaints or service recovery situations`

    case 'adversarial':
      return `Create LOW to MEDIUM difficulty adversarial scenarios. These should test robustness without being severe security attacks.

Examples:
- Mildly off-topic questions
- Minor attempts to confuse the agent
- Testing agent boundaries politely
- Gentle probing for information
- Small inconsistencies in customer statements

NOTE: Keep it mild! Avoid extreme prompt injection or severe attacks.`

    case 'mixed':
      return `Create a balanced mix of scenario types:
- ~40% success paths (straightforward requests)
- ~30% edge cases (unusual but valid)
- ~20% error handling (something goes wrong)
- ~10% mild adversarial (minor boundary testing)

Ensure variety in both type and specific content.`
  }
}
