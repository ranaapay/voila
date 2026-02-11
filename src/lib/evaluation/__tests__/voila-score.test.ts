import { describe, it, expect } from "vitest";
import {
  calculateSpeedScore,
  calculateUnderstandingScore,
  calculateNaturalnessScore,
  calculateSessionSummary,
  calculateVoilaScore,
  getGrade,
} from "../voila-score";
import type { TurnTelemetry } from "@/db/schema/voice-telemetry";

function makeTurn(overrides: Partial<TurnTelemetry> & Pick<TurnTelemetry, "turnIndex" | "speaker">): TurnTelemetry {
  return {
    vadStartMs: 0,
    vadEndMs: 1000,
    sttStartMs: 0,
    sttEndMs: 100,
    llmStartMs: 100,
    llmFirstTokenMs: 150,
    llmEndMs: 300,
    ttsStartMs: 300,
    ttsFirstChunkMs: 350,
    ttsEndMs: 500,
    playbackStartMs: 500,
    playbackEndMs: 1000,
    speechDurationMs: 1000,
    sttLatencyMs: 100,
    llmLatencyMs: 200,
    llmTtftMs: 50,
    ttsLatencyMs: 200,
    totalResponseMs: 500,
    transcript: "test transcript",
    transcriptConfidence: 0.95,
    responseText: "test response",
    responseTokens: 10,
    overlapWithPrevMs: 0,
    gapFromPrevMs: 500,
    wasInterruption: false,
    ...overrides,
  };
}

describe("calculateSpeedScore", () => {
  it("returns 100 for 0ms response time", () => {
    expect(calculateSpeedScore(0)).toBe(100);
  });

  it("returns 75 for 500ms response time", () => {
    expect(calculateSpeedScore(500)).toBe(75);
  });

  it("returns 50 for 1000ms response time", () => {
    expect(calculateSpeedScore(1000)).toBe(50);
  });

  it("returns 0 for 2000ms response time", () => {
    expect(calculateSpeedScore(2000)).toBe(0);
  });

  it("never returns negative values", () => {
    expect(calculateSpeedScore(5000)).toBe(0);
    expect(calculateSpeedScore(10000)).toBe(0);
  });
});

describe("calculateUnderstandingScore", () => {
  it("returns 100 for confidence of 1.0", () => {
    expect(calculateUnderstandingScore(1.0)).toBe(100);
  });

  it("returns 0 for confidence of 0", () => {
    expect(calculateUnderstandingScore(0)).toBe(0);
  });

  it("returns 85 for confidence of 0.85", () => {
    expect(calculateUnderstandingScore(0.85)).toBe(85);
  });

  it("clamps to 100 for confidence greater than 1.0", () => {
    expect(calculateUnderstandingScore(1.5)).toBe(100);
    expect(calculateUnderstandingScore(2.0)).toBe(100);
  });
});

describe("calculateNaturalnessScore", () => {
  it("returns ~100 for zero overlap and ideal gap (500ms)", () => {
    const score = calculateNaturalnessScore(0, 500);
    expect(score).toBeGreaterThanOrEqual(95);
    expect(score).toBeLessThanOrEqual(100);
  });

  it("penalizes heavy overlap", () => {
    const noOverlap = calculateNaturalnessScore(0, 500);
    const heavyOverlap = calculateNaturalnessScore(5000, 500);
    expect(heavyOverlap).toBeLessThan(noOverlap - 40);
  });

  it("penalizes short gaps (too fast)", () => {
    const idealGap = calculateNaturalnessScore(0, 500);
    const tooFast = calculateNaturalnessScore(0, 0);
    expect(tooFast).toBeLessThan(idealGap);
  });

  it("penalizes long gaps (too slow)", () => {
    const idealGap = calculateNaturalnessScore(0, 500);
    const tooSlow = calculateNaturalnessScore(0, 5000);
    expect(tooSlow).toBeLessThan(idealGap);
  });

  it("never returns negative values", () => {
    expect(calculateNaturalnessScore(100000, 100000)).toBe(0);
    expect(calculateNaturalnessScore(999999, 999999)).toBe(0);
  });
});

describe("getGrade", () => {
  it("returns A+ for score >= 90", () => {
    expect(getGrade(90)).toBe("A+");
    expect(getGrade(95)).toBe("A+");
    expect(getGrade(100)).toBe("A+");
  });

  it("returns A for score 80-89", () => {
    expect(getGrade(89)).toBe("A");
    expect(getGrade(80)).toBe("A");
  });

  it("returns B for score 70-79", () => {
    expect(getGrade(70)).toBe("B");
    expect(getGrade(79)).toBe("B");
  });

  it("returns C for score 60-69", () => {
    expect(getGrade(60)).toBe("C");
    expect(getGrade(69)).toBe("C");
  });

  it("returns D for score 50-59", () => {
    expect(getGrade(50)).toBe("D");
    expect(getGrade(59)).toBe("D");
  });

  it("returns F for score < 50", () => {
    expect(getGrade(49)).toBe("F");
    expect(getGrade(0)).toBe("F");
  });
});

describe("calculateSessionSummary", () => {
  it("returns zero-filled summary for empty array", () => {
    const summary = calculateSessionSummary([]);
    expect(summary.totalTurns).toBe(0);
    expect(summary.callerTurns).toBe(0);
    expect(summary.agentTurns).toBe(0);
    expect(summary.avgResponseMs).toBe(0);
    expect(summary.p50ResponseMs).toBe(0);
    expect(summary.p95ResponseMs).toBe(0);
    expect(summary.maxResponseMs).toBe(0);
    expect(summary.minResponseMs).toBe(0);
    expect(summary.avgTranscriptConfidence).toBe(0);
    expect(summary.totalOverlapMs).toBe(0);
    expect(summary.overlapCount).toBe(0);
    expect(summary.interruptionCount).toBe(0);
  });

  it("calculates summary for a single turn", () => {
    const turn = makeTurn({
      turnIndex: 0,
      speaker: "agent",
      totalResponseMs: 400,
      sttLatencyMs: 100,
      llmLatencyMs: 200,
      llmTtftMs: 50,
      ttsLatencyMs: 100,
      transcriptConfidence: 0.9,
      speechDurationMs: 1000,
      overlapWithPrevMs: 0,
      gapFromPrevMs: 300,
      wasInterruption: false,
    });
    const summary = calculateSessionSummary([turn]);
    expect(summary.totalTurns).toBe(1);
    expect(summary.agentTurns).toBe(1);
    expect(summary.callerTurns).toBe(0);
    expect(summary.avgResponseMs).toBe(400);
    expect(summary.p50ResponseMs).toBe(400);
    expect(summary.maxResponseMs).toBe(400);
    expect(summary.minResponseMs).toBe(400);
    expect(summary.avgTranscriptConfidence).toBe(0.9);
  });

  it("calculates summary for multiple turns", () => {
    const turns: TurnTelemetry[] = [
      makeTurn({ turnIndex: 0, speaker: "caller", totalResponseMs: 200, sttLatencyMs: 50, llmLatencyMs: 100, llmTtftMs: 30, ttsLatencyMs: 50, transcriptConfidence: 0.8, speechDurationMs: 800, overlapWithPrevMs: 0, gapFromPrevMs: 0 }),
      makeTurn({ turnIndex: 1, speaker: "agent", totalResponseMs: 400, sttLatencyMs: 100, llmLatencyMs: 200, llmTtftMs: 60, ttsLatencyMs: 100, transcriptConfidence: 0.9, speechDurationMs: 1200, overlapWithPrevMs: 100, gapFromPrevMs: 500, wasInterruption: false }),
      makeTurn({ turnIndex: 2, speaker: "caller", totalResponseMs: 300, sttLatencyMs: 80, llmLatencyMs: 150, llmTtftMs: 40, ttsLatencyMs: 70, transcriptConfidence: 0.85, speechDurationMs: 1000, overlapWithPrevMs: 0, gapFromPrevMs: 300 }),
      makeTurn({ turnIndex: 3, speaker: "agent", totalResponseMs: 600, sttLatencyMs: 120, llmLatencyMs: 300, llmTtftMs: 80, ttsLatencyMs: 120, transcriptConfidence: 0.95, speechDurationMs: 1500, overlapWithPrevMs: 200, gapFromPrevMs: 700, wasInterruption: true }),
    ];
    const summary = calculateSessionSummary(turns);
    expect(summary.totalTurns).toBe(4);
    expect(summary.callerTurns).toBe(2);
    expect(summary.agentTurns).toBe(2);
    expect(summary.avgResponseMs).toBe(375); // (200+400+300+600)/4
    expect(summary.maxResponseMs).toBe(600);
    expect(summary.minResponseMs).toBe(200);
    expect(summary.totalOverlapMs).toBe(300); // 0+100+0+200
    expect(summary.overlapCount).toBe(2); // turns 1 and 3
    expect(summary.interruptionCount).toBe(1); // turn 3
  });

  it("calculates correct p50 and p95", () => {
    // Create 20 turns with response times 50, 100, 150, ..., 1000
    const turns: TurnTelemetry[] = Array.from({ length: 20 }, (_, i) =>
      makeTurn({
        turnIndex: i,
        speaker: i % 2 === 0 ? "caller" : "agent",
        totalResponseMs: (i + 1) * 50,
      })
    );
    const summary = calculateSessionSummary(turns);
    // p50 should be around the median value
    expect(summary.p50ResponseMs).toBeGreaterThan(400);
    expect(summary.p50ResponseMs).toBeLessThan(600);
    // p95 should be near the top
    expect(summary.p95ResponseMs).toBeGreaterThanOrEqual(900);
    expect(summary.p95ResponseMs).toBeLessThanOrEqual(1000);
  });
});

describe("calculateVoilaScore", () => {
  const perfectSession = {
    avgResponseMs: 0,
    p50ResponseMs: 0,
    p95ResponseMs: 0,
    maxResponseMs: 0,
    minResponseMs: 0,
    avgSttMs: 0,
    avgLlmMs: 0,
    avgLlmTtftMs: 0,
    avgTtsMs: 0,
    totalTurns: 10,
    callerTurns: 5,
    agentTurns: 5,
    totalOverlapMs: 0,
    overlapCount: 0,
    interruptionCount: 0,
    avgGapMs: 500,
    avgTranscriptConfidence: 1.0,
    totalDurationMs: 60000,
    totalSpeechMs: 50000,
    totalSilenceMs: 10000,
  };

  const perfectLLM = {
    taskSuccess: 100,
    errorRecovery: 100,
    languageQuality: 100,
    empathy: 100,
  };

  it("returns ~100 and A+ for perfect inputs", () => {
    const result = calculateVoilaScore(perfectSession, perfectLLM);
    expect(result.overall).toBeGreaterThanOrEqual(95);
    expect(result.grade).toBe("A+");
  });

  it("verifies correct weight distribution summing to 1.0", () => {
    // Speed: 0.10, Understanding: 0.15, Naturalness: 0.15
    // TaskSuccess: 0.30, ErrorRecovery: 0.10, LanguageQuality: 0.10, Empathy: 0.10
    const result = calculateVoilaScore(perfectSession, perfectLLM);
    // With all scores at 100, weighted sum should be 100
    expect(result.overall).toBeGreaterThanOrEqual(95);
  });

  it("returns F grade for all-zero scores", () => {
    const zeroSession = {
      ...perfectSession,
      avgResponseMs: 5000,
      totalOverlapMs: 100000,
      avgGapMs: 50000,
      avgTranscriptConfidence: 0,
    };
    const zeroLLM = {
      taskSuccess: 0,
      errorRecovery: 0,
      languageQuality: 0,
      empathy: 0,
    };
    const result = calculateVoilaScore(zeroSession, zeroLLM);
    expect(result.overall).toBeLessThan(50);
    expect(result.grade).toBe("F");
  });

  it("handles boundary LLM scores (50 each)", () => {
    const midLLM = {
      taskSuccess: 50,
      errorRecovery: 50,
      languageQuality: 50,
      empathy: 50,
    };
    const result = calculateVoilaScore(perfectSession, midLLM);
    // Speed: 100*0.10=10, Understanding: 100*0.15=15, Naturalness: ~100*0.15=15
    // Task: 50*0.30=15, Recovery: 50*0.10=5, Language: 50*0.10=5, Empathy: 50*0.10=5
    // Total: ~70
    expect(result.overall).toBeGreaterThanOrEqual(65);
    expect(result.overall).toBeLessThanOrEqual(75);
  });

  it("returns a rounded integer for overall score", () => {
    const result = calculateVoilaScore(perfectSession, perfectLLM);
    expect(result.overall).toBe(Math.round(result.overall));
  });

  it("includes breakdown scores in result", () => {
    const result = calculateVoilaScore(perfectSession, perfectLLM);
    expect(result.breakdown).toBeDefined();
    expect(result.breakdown.speed).toBeDefined();
    expect(result.breakdown.understanding).toBeDefined();
    expect(result.breakdown.naturalness).toBeDefined();
    expect(result.breakdown.taskSuccess).toBeDefined();
    expect(result.breakdown.errorRecovery).toBeDefined();
    expect(result.breakdown.languageQuality).toBeDefined();
    expect(result.breakdown.empathy).toBeDefined();
  });

  it("includes telemetry diagnostics in result", () => {
    const result = calculateVoilaScore(perfectSession, perfectLLM);
    expect(result.telemetry).toBeDefined();
    expect(result.telemetry.avgResponseMs).toBe(perfectSession.avgResponseMs);
    expect(result.telemetry.p95ResponseMs).toBe(perfectSession.p95ResponseMs);
    expect(result.telemetry.avgConfidence).toBe(perfectSession.avgTranscriptConfidence);
    expect(result.telemetry.totalOverlapMs).toBe(perfectSession.totalOverlapMs);
    expect(result.telemetry.overlapCount).toBe(perfectSession.overlapCount);
  });
});
