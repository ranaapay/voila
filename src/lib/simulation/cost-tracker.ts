const MODEL_COSTS: Record<string, { input: number; output: number }> = {
  "gpt-4o": { input: 2.5, output: 10.0 }, // per 1M tokens
  "gpt-4o-mini": { input: 0.15, output: 0.6 }, // per 1M tokens
  "gemini-2.0-flash": { input: 0.10, output: 0.40 }, // per 1M tokens
  "gemini-2.5-pro": { input: 1.25, output: 10.0 }, // per 1M tokens
};

/**
 * Calculate cost in cents for a given model and token usage.
 */
export function calculateCost(
  model: string,
  inputTokens: number,
  outputTokens: number
): number {
  const costs = MODEL_COSTS[model] || MODEL_COSTS["gpt-4o"];
  return (inputTokens * costs.input + outputTokens * costs.output) / 1_000_000 * 100; // cents
}
