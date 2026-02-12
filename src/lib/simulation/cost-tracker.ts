const MODEL_COSTS: Record<string, { input: number; output: number }> = {
  "openai/gpt-4o": { input: 2.5, output: 10.0 }, // per 1M tokens
  "openai/gpt-4o-mini": { input: 0.15, output: 0.6 },
  "google/gemini-2.5-flash": { input: 0.10, output: 0.40 },
  "google/gemini-2.5-pro": { input: 1.25, output: 10.0 },
  "anthropic/claude-sonnet-4.5": { input: 3.0, output: 15.0 },
  "meta-llama/llama-4-maverick": { input: 0.5, output: 0.5 },
};

/**
 * Calculate cost in cents for a given model and token usage.
 */
export function calculateCost(
  model: string,
  inputTokens: number,
  outputTokens: number
): number {
  const costs = MODEL_COSTS[model] || MODEL_COSTS["openai/gpt-4o-mini"];
  return (inputTokens * costs.input + outputTokens * costs.output) / 1_000_000 * 100; // cents
}
