import type { DeepgramResult, TranscriptTurn } from "@/db/schema";

export interface SpeakerStats {
  speaker: number;
  wordCount: number;
  avgUtteranceLength: number;
  speakingTimeMs: number;
  sampleText: string;
}

export function analyzeSpeakers(
  deepgramResult: DeepgramResult
): SpeakerStats[] {
  const speakerMap = new Map<
    number,
    { wordCount: number; speakingTimeMs: number; utterances: string[] }
  >();

  // Aggregate word-level stats
  for (const word of deepgramResult.words) {
    const existing = speakerMap.get(word.speaker) ?? {
      wordCount: 0,
      speakingTimeMs: 0,
      utterances: [],
    };
    existing.wordCount++;
    existing.speakingTimeMs += (word.end - word.start) * 1000;
    speakerMap.set(word.speaker, existing);
  }

  // Collect utterance texts per speaker
  for (const utterance of deepgramResult.utterances) {
    const existing = speakerMap.get(utterance.speaker);
    if (existing) {
      existing.utterances.push(utterance.transcript);
    }
  }

  const stats: SpeakerStats[] = [];

  for (const [speaker, data] of speakerMap) {
    const avgUtteranceLength =
      data.utterances.length > 0
        ? data.utterances.reduce((sum, u) => sum + u.split(" ").length, 0) /
          data.utterances.length
        : 0;

    // Take first utterance as sample text (truncated)
    const sampleText =
      data.utterances[0]?.slice(0, 200) ?? "(no utterances)";

    stats.push({
      speaker,
      wordCount: data.wordCount,
      avgUtteranceLength: Math.round(avgUtteranceLength * 10) / 10,
      speakingTimeMs: Math.round(data.speakingTimeMs),
      sampleText,
    });
  }

  return stats.sort((a, b) => a.speaker - b.speaker);
}

export function suggestSpeakerMapping(
  stats: SpeakerStats[],
  firstSpeakerRole?: "caller" | "agent"
): { caller: number; agent: number } {
  if (stats.length < 2) {
    return { caller: 0, agent: 1 };
  }

  // If we know the role of the first speaker (e.g. from live transcript),
  // use that to assign mapping. Speaker 0 is typically whoever speaks first.
  if (firstSpeakerRole === "agent") {
    return { caller: stats[1].speaker, agent: stats[0].speaker };
  }

  // Default: first speaker is the caller
  return { caller: stats[0].speaker, agent: stats[1].speaker };
}

export function convertToTranscript(
  deepgramResult: DeepgramResult,
  mapping: { caller: number; agent: number }
): TranscriptTurn[] {
  return deepgramResult.utterances.map((u) => ({
    role: u.speaker === mapping.caller ? ("caller" as const) : ("agent" as const),
    content: u.transcript,
    timestamp: `${u.start.toFixed(2)}s`,
  }));
}
