import type { TurnTelemetry, SessionTelemetry } from "@/db/schema/voice-telemetry";
import type { LLMJudgeScores } from "./llm-judge-prompts";

/** All scores on 0-100 scale. The LLM judge returns 0-10; callers must multiply by 10 before passing here. */

export interface VoilaScoreResult {
  overall: number;
  grade: string;
  breakdown: {
    speed: number;
    understanding: number;
    naturalness: number;
    taskSuccess: number;
    errorRecovery: number;
    languageQuality: number;
    empathy: number;
  };
  telemetry: {
    avgResponseMs: number;
    p95ResponseMs: number;
    avgConfidence: number;
    totalOverlapMs: number;
    overlapCount: number;
  };
}

/**
 * Speed score with realistic thresholds for voice AI:
 * <500ms = 100pts (excellent)
 * 500-1000ms = 80-60pts (acceptable)
 * 1000-2000ms = 60-0pts (poor)
 * >2000ms = 0pts (fail)
 */
export function calculateSpeedScore(avgResponseMs: number): number {
  if (avgResponseMs < 500) return 100;
  if (avgResponseMs < 1000) return Math.round(100 - ((avgResponseMs - 500) / 500) * 40);
  if (avgResponseMs < 2000) return Math.round(60 - ((avgResponseMs - 1000) / 1000) * 60);
  return 0;
}


/**
 * Naturalness score with overlap and gap penalties for Turkish conversation.
 * Overlap is disruptive in voice conversation.
 * Ideal gap: 300-700ms (Turkish conversation pace)
 */
export function calculateNaturalnessScore(totalOverlapMs: number, avgGapMs: number): number {
  // Exponential overlap penalty: (totalOverlapMs / 500) ^ 1.5, capped at 80
  // Approximate penalties:
  //   500ms  → ~1pt    1000ms → ~3pts    2000ms → ~8pts
  //   3000ms → ~15pts  5000ms → ~32pts   9300ms+ → 80pts (cap)
  const overlapPenalty = totalOverlapMs > 0
    ? Math.min(80, Math.pow(totalOverlapMs / 500, 1.5))
    : 0;

  // Gap penalty: ideal 300-700ms (Turkish conversation pace)
  // Only penalize if too long (>700ms) or too short (<300ms)
  // Max gap penalty: 20pts
  const idealGap = 500;
  const gapDeviation = Math.abs(avgGapMs - idealGap);
  const gapPenalty = gapDeviation > 200
    ? Math.min(20, (gapDeviation - 200) / 50)
    : 0;

  return Math.max(0, 100 - overlapPenalty - gapPenalty);
}

/**
 * Letter grade from numeric score.
 */
export function getGrade(score: number): string {
  if (score >= 90) return "A+";
  if (score >= 80) return "A";
  if (score >= 70) return "B";
  if (score >= 60) return "C";
  if (score >= 50) return "D";
  return "F";
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = (p / 100) * (sorted.length - 1);
  const lower = Math.floor(idx);
  const upper = Math.ceil(idx);
  if (lower === upper) return sorted[lower];
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (idx - lower);
}

/**
 * Aggregate per-turn telemetry into a session summary.
 */
export function calculateSessionSummary(turns: TurnTelemetry[]): SessionTelemetry {
  if (turns.length === 0) {
    return {
      avgResponseMs: 0,
      p50ResponseMs: 0,
      p95ResponseMs: 0,
      maxResponseMs: 0,
      minResponseMs: 0,
      avgSttMs: 0,
      avgLlmMs: 0,
      avgLlmTtftMs: 0,
      avgTtsMs: 0,
      totalTurns: 0,
      callerTurns: 0,
      agentTurns: 0,
      totalOverlapMs: 0,
      overlapCount: 0,
      interruptionCount: 0,
      avgGapMs: 0,
      avgTranscriptConfidence: 0,
      totalDurationMs: 0,
      totalSpeechMs: 0,
      totalSilenceMs: 0,
      totalErrors: 0,
      sttErrorRate: 0,
      llmErrorRate: 0,
      ttsErrorRate: 0,
      callerSpeakingRate: undefined,
      agentSpeakingRate: undefined,
      avgPauseDurationMs: undefined,
      pauseFrequency: undefined,
      longPauseCount: undefined,
    };
  }

  const responseTimes = turns.map((t) => t.totalResponseMs).sort((a, b) => a - b);
  const totalResponse = responseTimes.reduce((s, v) => s + v, 0);
  const totalStt = turns.reduce((s, t) => s + t.sttLatencyMs, 0);
  const totalLlm = turns.reduce((s, t) => s + t.llmLatencyMs, 0);
  const totalLlmTtft = turns.reduce((s, t) => s + t.llmTtftMs, 0);
  const totalTts = turns.reduce((s, t) => s + t.ttsLatencyMs, 0);
  const totalConfidence = turns.reduce((s, t) => s + t.transcriptConfidence, 0);
  const totalOverlapMs = turns.reduce((s, t) => s + t.overlapWithPrevMs, 0);
  const overlapCount = turns.filter((t) => t.overlapWithPrevMs > 0).length;
  const interruptionCount = turns.filter((t) => t.wasInterruption).length;
  const totalGap = turns.reduce((s, t) => s + t.gapFromPrevMs, 0);
  const totalSpeechMs = turns.reduce((s, t) => s + t.speechDurationMs, 0);

  const callerTurns = turns.filter((t) => t.speaker === "caller").length;
  const agentTurns = turns.filter((t) => t.speaker === "agent").length;

  // Calculate error rates
  const sttErrors = turns.filter((t) => t.errors?.stt).length;
  const llmErrors = turns.filter((t) => t.errors?.llm).length;
  const ttsErrors = turns.filter((t) => t.errors?.tts).length;
  const totalErrors = sttErrors + llmErrors + ttsErrors;

  const n = turns.length;
  const lastTurn = turns[turns.length - 1];
  const totalDurationMs = Math.max(lastTurn.playbackEndMs, lastTurn.vadEndMs);

  // === Calculate prosody metrics ===

  // Speaking rate (words per minute) by speaker
  const callerWords = turns
    .filter((t) => t.speaker === "caller")
    .reduce((sum, t) => sum + (t.transcript?.split(/\s+/).filter(Boolean).length ?? 0), 0);
  const agentWords = turns
    .filter((t) => t.speaker === "agent")
    .reduce((sum, t) => sum + (t.responseText?.split(/\s+/).filter(Boolean).length ?? 0), 0);

  const callerSpeechTimeMin = turns
    .filter((t) => t.speaker === "caller")
    .reduce((sum, t) => sum + t.speechDurationMs, 0) / 60000; // Convert ms to minutes
  const agentSpeechTimeMin = turns
    .filter((t) => t.speaker === "agent")
    .reduce((sum, t) => sum + t.speechDurationMs, 0) / 60000;

  const callerSpeakingRate = callerSpeechTimeMin > 0 ? Math.round(callerWords / callerSpeechTimeMin) : undefined;
  const agentSpeakingRate = agentSpeechTimeMin > 0 ? Math.round(agentWords / agentSpeechTimeMin) : undefined;

  // Pause analysis (gaps between turns)
  const gaps = turns.map((t) => t.gapFromPrevMs).filter((g) => g > 0);
  const avgPauseDurationMs = gaps.length > 0 ? Math.round(gaps.reduce((s, g) => s + g, 0) / gaps.length) : undefined;
  const pauseFrequency = totalDurationMs > 0 ? Math.round((gaps.length / (totalDurationMs / 60000)) * 10) / 10 : undefined; // pauses per minute
  const longPauseCount = gaps.filter((g) => g > 2000).length; // pauses > 2 seconds

  // === PER-SPEAKER METRICS (FIX 2) ===

  // Filter turns by speaker
  const callerTurnData = turns.filter((t) => t.speaker === "caller");
  const agentTurnData = turns.filter((t) => t.speaker === "agent");

  // 1. PER-SPEAKER TIMING
  const callerResponseTimes = callerTurnData.map((t) => t.totalResponseMs).sort((a, b) => a - b);
  const callerAvgResponseMs = callerTurnData.length > 0
    ? Math.round(callerResponseTimes.reduce((s, v) => s + v, 0) / callerTurnData.length)
    : undefined;
  const callerP50ResponseMs = callerTurnData.length > 0 ? Math.round(percentile(callerResponseTimes, 50)) : undefined;
  const callerP95ResponseMs = callerTurnData.length > 0 ? Math.round(percentile(callerResponseTimes, 95)) : undefined;
  const callerMaxResponseMs = callerTurnData.length > 0 ? callerResponseTimes[callerResponseTimes.length - 1] : undefined;
  const callerMinResponseMs = callerTurnData.length > 0 ? callerResponseTimes[0] : undefined;
  const callerAvgSttMs = callerTurnData.length > 0
    ? Math.round(callerTurnData.reduce((s, t) => s + t.sttLatencyMs, 0) / callerTurnData.length)
    : undefined;

  const agentResponseTimes = agentTurnData.map((t) => t.totalResponseMs).sort((a, b) => a - b);
  const agentAvgResponseMs = agentTurnData.length > 0
    ? Math.round(agentResponseTimes.reduce((s, v) => s + v, 0) / agentTurnData.length)
    : undefined;
  const agentP50ResponseMs = agentTurnData.length > 0 ? Math.round(percentile(agentResponseTimes, 50)) : undefined;
  const agentP95ResponseMs = agentTurnData.length > 0 ? Math.round(percentile(agentResponseTimes, 95)) : undefined;
  const agentMaxResponseMs = agentTurnData.length > 0 ? agentResponseTimes[agentResponseTimes.length - 1] : undefined;
  const agentMinResponseMs = agentTurnData.length > 0 ? agentResponseTimes[0] : undefined;
  const agentAvgSttMs = agentTurnData.length > 0
    ? Math.round(agentTurnData.reduce((s, t) => s + t.sttLatencyMs, 0) / agentTurnData.length)
    : undefined;
  const callerAvgLlmMs = callerTurnData.length > 0
    ? Math.round(callerTurnData.reduce((s, t) => s + t.llmLatencyMs, 0) / callerTurnData.length)
    : undefined;
  const callerAvgLlmTtftMs = callerTurnData.length > 0
    ? Math.round(callerTurnData.reduce((s, t) => s + t.llmTtftMs, 0) / callerTurnData.length)
    : undefined;
  const callerAvgTtsMs = callerTurnData.length > 0
    ? Math.round(callerTurnData.reduce((s, t) => s + t.ttsLatencyMs, 0) / callerTurnData.length)
    : undefined;

  const agentAvgLlmMs = agentTurnData.length > 0
    ? Math.round(agentTurnData.reduce((s, t) => s + t.llmLatencyMs, 0) / agentTurnData.length)
    : undefined;
  const agentAvgLlmTtftMs = agentTurnData.length > 0
    ? Math.round(agentTurnData.reduce((s, t) => s + t.llmTtftMs, 0) / agentTurnData.length)
    : undefined;
  const agentAvgTtsMs = agentTurnData.length > 0
    ? Math.round(agentTurnData.reduce((s, t) => s + t.ttsLatencyMs, 0) / agentTurnData.length)
    : undefined;

  // 2. PER-SPEAKER SPEECH
  const callerSpeechMs = callerTurnData.reduce((s, t) => s + t.speechDurationMs, 0);
  const agentSpeechMs = agentTurnData.reduce((s, t) => s + t.speechDurationMs, 0);
  const callerSilenceMs = totalDurationMs - callerSpeechMs - agentSpeechMs;
  const agentSilenceMs = callerSilenceMs; // Silence is shared
  const callerAvgTurnDurationMs = callerTurnData.length > 0
    ? Math.round(callerSpeechMs / callerTurnData.length)
    : undefined;
  const agentAvgTurnDurationMs = agentTurnData.length > 0
    ? Math.round(agentSpeechMs / agentTurnData.length)
    : undefined;

  // 3. PER-SPEAKER QUALITY
  const callerConfidenceSum = callerTurnData.reduce((s, t) => s + t.transcriptConfidence, 0);
  const callerAvgConfidence = callerTurnData.length > 0
    ? callerConfidenceSum / callerTurnData.length
    : undefined;
  const agentConfidenceSum = agentTurnData.reduce((s, t) => s + t.transcriptConfidence, 0);
  const agentAvgConfidence = agentTurnData.length > 0
    ? agentConfidenceSum / agentTurnData.length
    : undefined;
  const callerLowConfidenceWordRatio = callerAvgConfidence && callerAvgConfidence < 0.7 ? 1.0 - callerAvgConfidence : undefined;
  const agentLowConfidenceWordRatio = agentAvgConfidence && agentAvgConfidence < 0.7 ? 1.0 - agentAvgConfidence : undefined;

  // 4. PER-SPEAKER INTERRUPTIONS
  let callerInterruptedCount = 0;
  let agentInterruptedCount = 0;
  let callerInterruptionCount = 0;
  let agentInterruptionCount = 0;
  let callerInitiatedOverlapMs = 0;
  let agentInitiatedOverlapMs = 0;
  let callerInitiatedOverlapCount = 0;
  let agentInitiatedOverlapCount = 0;

  for (let i = 1; i < turns.length; i++) {
    const turn = turns[i];
    if (turn.overlapWithPrevMs > 0) {
      if (turn.speaker === "caller") {
        callerInitiatedOverlapMs += turn.overlapWithPrevMs;
        callerInitiatedOverlapCount++;
      } else {
        agentInitiatedOverlapMs += turn.overlapWithPrevMs;
        agentInitiatedOverlapCount++;
      }
    }
    if (turn.wasInterruption) {
      if (turn.speaker === "caller") {
        callerInterruptionCount++;
        agentInterruptedCount++;
      } else {
        agentInterruptionCount++;
        callerInterruptedCount++;
      }
    }
  }

  const callerInterruptionRate = callerTurnData.length > 0
    ? callerInterruptionCount / callerTurnData.length
    : undefined;
  const agentInterruptionRate = agentTurnData.length > 0
    ? agentInterruptionCount / agentTurnData.length
    : undefined;

  // 5. PER-SPEAKER VOICE QUALITY (PAUSES)
  const callerGaps = turns
    .filter((t, i) => i > 0 && turns[i - 1].speaker === "caller")
    .map((t) => t.gapFromPrevMs)
    .filter((g) => g > 0);
  const callerAvgPauseDurationMs = callerGaps.length > 0
    ? Math.round(callerGaps.reduce((s, g) => s + g, 0) / callerGaps.length)
    : undefined;
  const callerPauseFrequency = totalDurationMs > 0 && callerGaps.length > 0
    ? Math.round((callerGaps.length / (totalDurationMs / 60000)) * 10) / 10
    : undefined;
  const callerLongPauseCount = callerGaps.filter((g) => g > 2000).length;

  const agentGaps = turns
    .filter((t, i) => i > 0 && turns[i - 1].speaker === "agent")
    .map((t) => t.gapFromPrevMs)
    .filter((g) => g > 0);
  const agentAvgPauseDurationMs = agentGaps.length > 0
    ? Math.round(agentGaps.reduce((s, g) => s + g, 0) / agentGaps.length)
    : undefined;
  const agentPauseFrequency = totalDurationMs > 0 && agentGaps.length > 0
    ? Math.round((agentGaps.length / (totalDurationMs / 60000)) * 10) / 10
    : undefined;
  const agentLongPauseCount = agentGaps.filter((g) => g > 2000).length;

  return {
    avgResponseMs: Math.round(totalResponse / n),
    p50ResponseMs: Math.round(percentile(responseTimes, 50)),
    p95ResponseMs: Math.round(percentile(responseTimes, 95)),
    maxResponseMs: responseTimes[responseTimes.length - 1],
    minResponseMs: responseTimes[0],
    avgSttMs: Math.round(totalStt / n),
    avgLlmMs: Math.round(totalLlm / n),
    avgLlmTtftMs: Math.round(totalLlmTtft / n),
    avgTtsMs: Math.round(totalTts / n),
    totalTurns: n,
    callerTurns,
    agentTurns,
    totalOverlapMs,
    overlapCount,
    interruptionCount,
    avgGapMs: Math.round(totalGap / n),
    avgTranscriptConfidence: totalConfidence / n,
    totalDurationMs,
    totalSpeechMs,
    totalSilenceMs: totalDurationMs - totalSpeechMs,
    totalErrors,
    sttErrorRate: sttErrors / n,
    llmErrorRate: llmErrors / n,
    ttsErrorRate: ttsErrors / n,
    // Prosody metrics
    callerSpeakingRate,
    agentSpeakingRate,
    avgPauseDurationMs,
    pauseFrequency,
    longPauseCount,
    // Per-speaker timing
    callerAvgResponseMs,
    callerP50ResponseMs,
    callerP95ResponseMs,
    callerMaxResponseMs,
    callerMinResponseMs,
    callerAvgSttMs,
    callerAvgLlmMs,
    callerAvgLlmTtftMs,
    callerAvgTtsMs,
    agentAvgResponseMs,
    agentP50ResponseMs,
    agentP95ResponseMs,
    agentMaxResponseMs,
    agentMinResponseMs,
    agentAvgSttMs,
    agentAvgLlmMs,
    agentAvgLlmTtftMs,
    agentAvgTtsMs,
    // Per-speaker speech
    callerSpeechMs,
    callerSilenceMs,
    callerAvgTurnDurationMs,
    agentSpeechMs,
    agentSilenceMs,
    agentAvgTurnDurationMs,
    // Per-speaker quality
    callerAvgConfidence,
    callerLowConfidenceWordRatio,
    agentAvgConfidence,
    agentLowConfidenceWordRatio,
    // Per-speaker interruptions
    callerInterruptedCount,
    callerInterruptionCount,
    callerInitiatedOverlapMs,
    callerInitiatedOverlapCount,
    callerInterruptionRate,
    agentInterruptedCount,
    agentInterruptionCount,
    agentInitiatedOverlapMs,
    agentInitiatedOverlapCount,
    agentInterruptionRate,
    // Per-speaker pauses
    callerAvgPauseDurationMs,
    callerPauseFrequency,
    callerLongPauseCount,
    agentAvgPauseDurationMs,
    agentPauseFrequency,
    agentLongPauseCount,
  };
}

/**
 * Calculate the composite Voila score from session telemetry and LLM judge scores.
 *
 * Weights: speed 0.10, understanding 0.15, naturalness 0.15,
 *          taskSuccess 0.30, errorRecovery 0.10, languageQuality 0.10, empathy 0.10
 */
export function calculateVoilaScore(
  session: SessionTelemetry,
  llm: LLMJudgeScores
): VoilaScoreResult {
  const speed = calculateSpeedScore(session.avgResponseMs);
  const naturalness = calculateNaturalnessScore(session.totalOverlapMs, session.avgGapMs);

  // Understanding now comes from LLM judge (semantic comprehension), not STT confidence
  const weighted =
    speed * 0.10 +
    llm.understanding * 0.15 +
    naturalness * 0.15 +
    llm.taskSuccess * 0.30 +
    llm.errorRecovery * 0.10 +
    llm.languageQuality * 0.10 +
    llm.empathy * 0.10;

  const overall = Math.round(weighted);

  return {
    overall,
    grade: getGrade(overall),
    breakdown: {
      speed: Math.round(speed),
      understanding: llm.understanding,  // LLM score 0-100
      naturalness: Math.round(naturalness),
      taskSuccess: llm.taskSuccess,
      errorRecovery: llm.errorRecovery,
      languageQuality: llm.languageQuality,
      empathy: llm.empathy,
    },
    telemetry: {
      avgResponseMs: session.avgResponseMs,
      p95ResponseMs: session.p95ResponseMs,
      avgConfidence: session.avgTranscriptConfidence,
      totalOverlapMs: session.totalOverlapMs,
      overlapCount: session.overlapCount,
    },
  };
}
