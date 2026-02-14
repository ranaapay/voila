/**
 * Cost tracking for real-time voice tests.
 *
 * Tracks costs from multiple services:
 * - LiveKit: Per participant-minute
 * - Deepgram: Per audio minute (streaming)
 * - fal.ai: Per 1,000 characters TTS
 * - fal.ai OpenRouter: Per token (caller/agent LLM)
 * - Evaluation: Per metric (judge LLM)
 */

// Cost rates (in cents)
const RATES = {
  // LiveKit: $0.08/min per participant
  LIVEKIT_PER_PARTICIPANT_MINUTE_CENTS: 8,

  // Deepgram streaming: $0.0043/min
  DEEPGRAM_STREAMING_PER_MINUTE_CENTS: 0.43,

  // fal.ai F5 TTS: $0.05/1000 chars
  FAL_TTS_PER_1K_CHARS_CENTS: 5,

  // fal.ai OpenRouter GPT-4o-mini: ~$0.001/turn
  OPENROUTER_PER_TURN_CENTS: 0.01,

  // Evaluation: ~$0.002/metric (using fal.ai OpenRouter judge)
  EVALUATION_PER_METRIC_CENTS: 0.2,
};

export interface VoiceSessionCost {
  // Duration in milliseconds
  durationMs: number;

  // Turn count for LLM cost estimation
  turnCount: number;

  // Character count for TTS cost estimation
  ttsCharacterCount: number;

  // Number of metrics evaluated
  metricsEvaluated: number;
}

export interface CostBreakdown {
  livekit: number;
  deepgram: number;
  falaiTts: number;
  openrouterLlm: number;
  evaluation: number;
  total: number;
}

/**
 * Calculate cost breakdown for a voice session
 */
export function calculateVoiceSessionCost(params: VoiceSessionCost): CostBreakdown {
  const durationMinutes = params.durationMs / 60000;

  // LiveKit: 2 participants (caller + agent) for the duration
  const livekit =
    durationMinutes * 2 * RATES.LIVEKIT_PER_PARTICIPANT_MINUTE_CENTS;

  // Deepgram: Streaming STT for the duration
  const deepgram = durationMinutes * RATES.DEEPGRAM_STREAMING_PER_MINUTE_CENTS;

  // fal.ai TTS: Per 1000 characters
  const falaiTts =
    (params.ttsCharacterCount / 1000) * RATES.FAL_TTS_PER_1K_CHARS_CENTS;

  // fal.ai OpenRouter LLM: Per turn for caller/agent responses
  const openrouterLlm = params.turnCount * RATES.OPENROUTER_PER_TURN_CENTS;

  // Evaluation: Per metric
  const evaluation =
    params.metricsEvaluated * RATES.EVALUATION_PER_METRIC_CENTS;

  const total = livekit + deepgram + falaiTts + openrouterLlm + evaluation;

  return {
    livekit: Math.round(livekit * 100) / 100,
    deepgram: Math.round(deepgram * 100) / 100,
    falaiTts: Math.round(falaiTts * 100) / 100,
    openrouterLlm: Math.round(openrouterLlm * 100) / 100,
    evaluation: Math.round(evaluation * 100) / 100,
    total: Math.round(total * 100) / 100,
  };
}

/**
 * Estimate cost for a planned voice test
 */
export function estimateVoiceTestCost(params: {
  estimatedDurationMinutes: number;
  estimatedTurns: number;
  metricsCount: number;
}): CostBreakdown {
  // Estimate ~50 chars per turn for TTS (caller responses only)
  const estimatedTtsChars = params.estimatedTurns * 50;

  return calculateVoiceSessionCost({
    durationMs: params.estimatedDurationMinutes * 60000,
    turnCount: params.estimatedTurns,
    ttsCharacterCount: estimatedTtsChars,
    metricsEvaluated: params.metricsCount,
  });
}

/**
 * Get a human-readable cost summary
 */
export function formatCostBreakdown(cost: CostBreakdown): string {
  const lines = [
    `LiveKit (room):     $${(cost.livekit / 100).toFixed(4)}`,
    `Deepgram (STT):     $${(cost.deepgram / 100).toFixed(4)}`,
    `fal.ai (TTS):       $${(cost.falaiTts / 100).toFixed(4)}`,
    `OpenRouter (LLM):    $${(cost.openrouterLlm / 100).toFixed(4)}`,
    `Evaluation:         $${(cost.evaluation / 100).toFixed(4)}`,
    `────────────────────────────`,
    `Total:              $${(cost.total / 100).toFixed(4)}`,
  ];
  return lines.join("\n");
}

/**
 * Compare voice test cost vs simulation cost
 */
export function compareVoiceVsSimulationCost(params: {
  voiceDurationMinutes: number;
  voiceTurns: number;
  simulationTurns: number;
  metricsCount: number;
}): {
  voiceCost: number;
  simulationCost: number;
  ratio: number;
} {
  const voiceCost = estimateVoiceTestCost({
    estimatedDurationMinutes: params.voiceDurationMinutes,
    estimatedTurns: params.voiceTurns,
    metricsCount: params.metricsCount,
  }).total;

  // Simulation is just LLM calls + evaluation
  // Roughly $0.01 per conversation + evaluation
  const simulationCost =
    1 + params.metricsCount * RATES.EVALUATION_PER_METRIC_CENTS;

  return {
    voiceCost: Math.round(voiceCost) / 100, // in dollars
    simulationCost: Math.round(simulationCost) / 100, // in dollars
    ratio: voiceCost / simulationCost,
  };
}
