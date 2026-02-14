import { generateWithFal } from "@/lib/llm/client";
import { judgeModel } from "@/lib/llm/models";
import { buildJudgePrompt } from "./judge-prompt";
import { retryWithBackoff } from "@/lib/llm/retry";
import { calculateCost } from "@/lib/simulation/cost-tracker";

export interface MetricInput {
  name: string;
  rubric: string;
  scoreRange: number;
}

export interface MetricScore {
  metricName: string;
  score: number;
  reasoning: string;
  maxScore: number;
  inputTokens?: number;
  outputTokens?: number;
}

export interface EvaluationResult {
  overallScore: number;
  passFail: boolean;
  scores: MetricScore[];
  totalTokensUsed: number;
  totalCostCents: number;
}

/**
 * Parse JSON from an LLM response, handling markdown code fences.
 */
function parseJudgeResponse(text: string): { score: number; reasoning: string } {
  // Strip markdown code fences if present
  let cleaned = text.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/, "").replace(/\s*```$/, "");
  }

  try {
    const parsed = JSON.parse(cleaned);
    return {
      score: Number(parsed.score),
      reasoning: String(parsed.reasoning || ""),
    };
  } catch {
    // Fallback: try to extract score and reasoning via regex
    const scoreMatch = cleaned.match(/"score"\s*:\s*(\d+(?:\.\d+)?)/);
    const reasoningMatch = cleaned.match(/"reasoning"\s*:\s*"([^"]+)"/);

    if (scoreMatch) {
      return {
        score: Number(scoreMatch[1]),
        reasoning: reasoningMatch?.[1] || "Unable to parse reasoning",
      };
    }

    throw new Error(`Failed to parse judge response: ${text}`);
  }
}

/**
 * Evaluate a single metric for a conversation.
 */
async function evaluateMetric(params: {
  transcript: Array<{ role: string; content: string }>;
  agentSystemPrompt: string;
  scenarioContext?: {
    personaDescription: string;
    goal: string;
    successCriteria: string | null;
  };
  metric: MetricInput;
}): Promise<MetricScore> {
  try {
    const prompt = buildJudgePrompt({
      transcript: params.transcript,
      agentSystemPrompt: params.agentSystemPrompt,
      scenarioContext: params.scenarioContext,
      metricName: params.metric.name,
      rubric: params.metric.rubric,
      maxScore: params.metric.scoreRange,
    });

    const result = await retryWithBackoff(() =>
      generateWithFal({
        model: judgeModel,
        prompt,
        temperature: 0,
      })
    );

    const parsed = parseJudgeResponse(result.text);

    // Clamp score to valid range
    const score = Math.max(1, Math.min(params.metric.scoreRange, parsed.score));

    return {
      metricName: params.metric.name,
      score,
      reasoning: parsed.reasoning,
      maxScore: params.metric.scoreRange,
      inputTokens: result.usage.promptTokens,
      outputTokens: result.usage.completionTokens,
    };
  } catch (error) {
    return {
      metricName: params.metric.name,
      score: 0,
      reasoning: `Evaluation failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      maxScore: params.metric.scoreRange,
      inputTokens: 0,
      outputTokens: 0,
    };
  }
}

/**
 * Evaluate a conversation across all metrics in parallel.
 * Returns overall score (average), pass/fail, and per-metric scores.
 */
export async function evaluateConversation(params: {
  transcript: Array<{ role: string; content: string }>;
  agentSystemPrompt: string;
  scenario?: {
    personaDescription: string;
    goal: string;
    successCriteria: string | null;
  };
  metrics: MetricInput[];
  passThreshold?: number;
}): Promise<EvaluationResult> {
  // Evaluate all metrics in parallel
  const scores = await Promise.all(
    params.metrics.map((metric) =>
      evaluateMetric({
        transcript: params.transcript,
        agentSystemPrompt: params.agentSystemPrompt,
        scenarioContext: params.scenario ?? undefined,
        metric,
      })
    )
  );

  // Include all scores in normalization - 0s contribute 0 naturally
  const normalizedScores = scores.map((s) => (s.score / s.maxScore) * 10);
  const overallScore = normalizedScores.length > 0
    ? normalizedScores.reduce((sum, s) => sum + s, 0) / normalizedScores.length
    : 0;

  const threshold = params.passThreshold ?? 6.0;

  // Calculate total token usage and cost for evaluation
  const totalTokensUsed = scores.reduce(
    (sum, s) => sum + (s.inputTokens ?? 0) + (s.outputTokens ?? 0),
    0
  );
  const totalCostCents = scores.reduce(
    (sum, s) =>
      sum + calculateCost(judgeModel, s.inputTokens ?? 0, s.outputTokens ?? 0),
    0
  );

  return {
    overallScore: Math.round(overallScore * 100) / 100,
    passFail: overallScore >= threshold,
    scores,
    totalTokensUsed,
    totalCostCents,
  };
}
