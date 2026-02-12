export interface ModelInfo {
  id: string;
  name: string;
  provider: "fal-openrouter";
  inputCostPer1kTokens: number;
  outputCostPer1kTokens: number;
}

export const models: Record<string, ModelInfo> = {
  "openai/gpt-4o-mini": {
    id: "openai/gpt-4o-mini",
    name: "GPT-4o Mini",
    provider: "fal-openrouter",
    inputCostPer1kTokens: 0.00015,
    outputCostPer1kTokens: 0.0006,
  },
  "openai/gpt-4o": {
    id: "openai/gpt-4o",
    name: "GPT-4o",
    provider: "fal-openrouter",
    inputCostPer1kTokens: 0.0025,
    outputCostPer1kTokens: 0.01,
  },
  "google/gemini-2.5-flash": {
    id: "google/gemini-2.5-flash",
    name: "Gemini 2.5 Flash",
    provider: "fal-openrouter",
    inputCostPer1kTokens: 0.0001,
    outputCostPer1kTokens: 0.0004,
  },
  "google/gemini-2.5-pro": {
    id: "google/gemini-2.5-pro",
    name: "Gemini 2.5 Pro",
    provider: "fal-openrouter",
    inputCostPer1kTokens: 0.00125,
    outputCostPer1kTokens: 0.01,
  },
  "anthropic/claude-sonnet-4.5": {
    id: "anthropic/claude-sonnet-4.5",
    name: "Claude Sonnet 4.5",
    provider: "fal-openrouter",
    inputCostPer1kTokens: 0.003,
    outputCostPer1kTokens: 0.015,
  },
  "meta-llama/llama-4-maverick": {
    id: "meta-llama/llama-4-maverick",
    name: "Llama 4 Maverick",
    provider: "fal-openrouter",
    inputCostPer1kTokens: 0.0005,
    outputCostPer1kTokens: 0.0005,
  },
};

export const modelIds = Object.keys(models) as [string, ...string[]];

/** Default model for agent simulation */
export const defaultAgentModel = "openai/gpt-4o-mini";

/** Model used by the simulated caller */
export const callerModel = "openai/gpt-4o-mini";

/** Model used for evaluation judging */
export const judgeModel = "openai/gpt-4o-mini";

export function getModel(modelId: string): ModelInfo {
  const model = models[modelId];
  if (!model) {
    throw new Error(`Unknown model: ${modelId}`);
  }
  return model;
}

export function calculateCostCents(
  modelId: string,
  inputTokens: number,
  outputTokens: number
): number {
  const model = models[modelId];
  if (!model) return 0;
  const inputCost = (inputTokens / 1000) * model.inputCostPer1kTokens;
  const outputCost = (outputTokens / 1000) * model.outputCostPer1kTokens;
  return (inputCost + outputCost) * 100;
}
