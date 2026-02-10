import type { DeepgramResult } from "@/db/schema";

export interface AudioFeatures {
  avgResponseLatencyMs: number;
  avgSpeechRate: number;
  silenceRatio: number;
  overlapDurationMs: number;
  turnCount: number;
  avgTurnDurationMs: number;
  perTurnLatencies: number[];
  averageConfidence: number;
  lowConfidenceWordRatio: number;
  agentConfidence: number;
  callerConfidence: number;
  // Interruption metrics
  agentInterruptedCount: number;
  callerInterruptedCount: number;
  totalInterruptions: number;
  interruptionRate: number; // interruptions per turn
  agentInterruptionRate: number; // agent interrupted / agent turns
}

export interface Turn {
  speaker: number;
  role: "caller" | "agent";
  start: number;
  end: number;
  wordCount: number;
}

export function groupWordsIntoTurns(
  words: DeepgramResult["words"],
  speakerMapping: { caller: number; agent: number }
): Turn[] {
  if (words.length === 0) return [];

  const turns: Turn[] = [];
  let currentSpeaker = words[0].speaker;
  let turnStart = words[0].start;
  let turnEnd = words[0].end;
  let wordCount = 1;

  for (let i = 1; i < words.length; i++) {
    const word = words[i];

    if (word.speaker === currentSpeaker) {
      turnEnd = word.end;
      wordCount++;
    } else {
      turns.push({
        speaker: currentSpeaker,
        role:
          currentSpeaker === speakerMapping.caller ? "caller" : "agent",
        start: turnStart,
        end: turnEnd,
        wordCount,
      });
      currentSpeaker = word.speaker;
      turnStart = word.start;
      turnEnd = word.end;
      wordCount = 1;
    }
  }

  turns.push({
    speaker: currentSpeaker,
    role: currentSpeaker === speakerMapping.caller ? "caller" : "agent",
    start: turnStart,
    end: turnEnd,
    wordCount,
  });

  return turns;
}

export function calculateTurnLatencies(turns: Turn[]): number[] {
  const latencies: number[] = [];

  for (let i = 1; i < turns.length; i++) {
    if (turns[i].speaker !== turns[i - 1].speaker) {
      const gap = (turns[i].start - turns[i - 1].end) * 1000;
      latencies.push(Math.max(0, gap));
    }
  }

  return latencies;
}

export function calculateOverlaps(turns: Turn[]): number {
  let totalOverlapMs = 0;

  for (let i = 1; i < turns.length; i++) {
    if (turns[i].speaker !== turns[i - 1].speaker) {
      const overlap = turns[i - 1].end - turns[i].start;
      if (overlap > 0) {
        totalOverlapMs += overlap * 1000;
      }
    }
  }

  return totalOverlapMs;
}

function mean(arr: number[]): number {
  if (arr.length === 0) return 0;
  return arr.reduce((sum, v) => sum + v, 0) / arr.length;
}

export function extractAudioFeatures(
  deepgramResult: DeepgramResult,
  speakerMapping: { caller: number; agent: number }
): AudioFeatures {
  const turns = groupWordsIntoTurns(deepgramResult.words, speakerMapping);
  const allLatencies = calculateTurnLatencies(turns);

  // Filter for agent response latencies only (latency before an agent turn)
  const agentLatencies: number[] = [];
  for (let i = 1; i < turns.length; i++) {
    if (
      turns[i].role === "agent" &&
      turns[i - 1].role === "caller"
    ) {
      const gap = (turns[i].start - turns[i - 1].end) * 1000;
      agentLatencies.push(Math.max(0, gap));
    }
  }

  const totalWords = deepgramResult.words.length;
  const durationMinutes = deepgramResult.durationSeconds / 60;
  const avgSpeechRate = durationMinutes > 0 ? totalWords / durationMinutes : 0;

  // Calculate total silence
  let totalSilenceMs = 0;
  for (let i = 1; i < turns.length; i++) {
    const gap = turns[i].start - turns[i - 1].end;
    if (gap > 0) {
      totalSilenceMs += gap * 1000;
    }
  }
  const silenceRatio =
    deepgramResult.durationSeconds > 0
      ? totalSilenceMs / 1000 / deepgramResult.durationSeconds
      : 0;

  const overlapDurationMs = calculateOverlaps(turns);

  const turnDurations = turns.map((t) => (t.end - t.start) * 1000);

  // Calculate confidence metrics
  const allConfidences = deepgramResult.words.map((w) => w.confidence);
  const averageConfidence = mean(allConfidences);
  const lowConfidenceWordRatio =
    allConfidences.length > 0
      ? allConfidences.filter((c) => c < 0.7).length / allConfidences.length
      : 0;

  // Per-speaker confidence
  const agentWords = deepgramResult.words.filter(
    (w) => w.speaker === speakerMapping.agent
  );
  const callerWords = deepgramResult.words.filter(
    (w) => w.speaker === speakerMapping.caller
  );
  const agentConfidence = mean(agentWords.map((w) => w.confidence));
  const callerConfidence = mean(callerWords.map((w) => w.confidence));

  // Calculate interruptions (overlap indicates one speaker cut off the other)
  // An interruption occurs when the next speaker starts before the previous finishes (overlap > 0)
  let agentInterruptedCount = 0;
  let callerInterruptedCount = 0;

  for (let i = 1; i < turns.length; i++) {
    const prevTurn = turns[i - 1];
    const currTurn = turns[i];

    // Check if there's an overlap (current turn starts before previous ends)
    const overlap = prevTurn.end - currTurn.start;
    if (overlap > 0) {
      // The previous speaker was interrupted by the current speaker
      if (prevTurn.role === "agent") {
        agentInterruptedCount++;
      } else {
        callerInterruptedCount++;
      }
    }
  }

  const totalInterruptions = agentInterruptedCount + callerInterruptedCount;
  const interruptionRate = turns.length > 0 ? totalInterruptions / turns.length : 0;

  // Calculate agent-specific interruption rate (how often agent gets interrupted)
  const agentTurns = turns.filter(t => t.role === "agent").length;
  const agentInterruptionRate = agentTurns > 0 ? agentInterruptedCount / agentTurns : 0;

  return {
    avgResponseLatencyMs: mean(agentLatencies),
    avgSpeechRate: Math.round(avgSpeechRate),
    silenceRatio: Math.round(silenceRatio * 100) / 100,
    overlapDurationMs: Math.round(overlapDurationMs),
    turnCount: turns.length,
    avgTurnDurationMs: Math.round(mean(turnDurations)),
    perTurnLatencies: allLatencies.map((l) => Math.round(l)),
    averageConfidence: Math.round(averageConfidence * 100) / 100,
    lowConfidenceWordRatio: Math.round(lowConfidenceWordRatio * 100) / 100,
    agentConfidence: Math.round(agentConfidence * 100) / 100,
    callerConfidence: Math.round(callerConfidence * 100) / 100,
    agentInterruptedCount,
    callerInterruptedCount,
    totalInterruptions,
    interruptionRate: Math.round(interruptionRate * 100) / 100,
    agentInterruptionRate: Math.round(agentInterruptionRate * 100) / 100,
  };
}
