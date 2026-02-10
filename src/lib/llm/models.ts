export interface ModelInfo {
  id: string;
  name: string;
  provider: "openai" | "google" | "groq";
  inputCostPer1kTokens: number;
  outputCostPer1kTokens: number;
}

export const models: Record<string, ModelInfo> = {
  "gpt-4o": {
    id: "gpt-4o",
    name: "GPT-4o",
    provider: "openai",
    inputCostPer1kTokens: 0.0025,
    outputCostPer1kTokens: 0.01,
  },
  "gpt-4o-mini": {
    id: "gpt-4o-mini",
    name: "GPT-4o Mini",
    provider: "openai",
    inputCostPer1kTokens: 0.00015,
    outputCostPer1kTokens: 0.0006,
  },
  "gemini-2.0-flash": {
    id: "gemini-2.0-flash",
    name: "Gemini 2.0 Flash",
    provider: "google",
    inputCostPer1kTokens: 0.0001,
    outputCostPer1kTokens: 0.0004,
  },
  "gemini-2.5-pro": {
    id: "gemini-2.5-pro",
    name: "Gemini 2.5 Pro",
    provider: "google",
    inputCostPer1kTokens: 0.00125,
    outputCostPer1kTokens: 0.01,
  },
  "llama-3.3-70b-versatile": {
    id: "llama-3.3-70b-versatile",
    name: "Llama 3.3 70B (Groq)",
    provider: "groq",
    inputCostPer1kTokens: 0.00059,
    outputCostPer1kTokens: 0.00079,
  },
  "llama-3.1-8b-instant": {
    id: "llama-3.1-8b-instant",
    name: "Llama 3.1 8B (Groq)",
    provider: "groq",
    inputCostPer1kTokens: 0.00005,
    outputCostPer1kTokens: 0.00008,
  },
  "gemma2-9b-it": {
    id: "gemma2-9b-it",
    name: "Gemma 2 9B (Groq)",
    provider: "groq",
    inputCostPer1kTokens: 0.0002,
    outputCostPer1kTokens: 0.0002,
  },
};

export const modelIds = Object.keys(models) as [string, ...string[]];

export const defaultAgentModel = "gemini-2.0-flash";
export const callerModel = "llama-3.1-8b-instant";
export const judgeModel = "llama-3.3-70b-versatile";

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
  const model = getModel(modelId);
  const inputCost = (inputTokens / 1000) * model.inputCostPer1kTokens;
  const outputCost = (outputTokens / 1000) * model.outputCostPer1kTokens;
  return (inputCost + outputCost) * 100; // convert to cents
}
