import type { AudioFeatures } from "./features";

export interface LiveKitChatItem {
  id: string;
  type: "message" | "agent_handoff";
  role?: "user" | "assistant";
  content?: string[];
  interrupted?: boolean;
  transcript_confidence?: number;
  metrics?: {
    started_speaking_at?: number;
    stopped_speaking_at?: number;
    transcription_delay?: number;
    end_of_turn_delay?: number;
    llm_node_ttft?: number;
    tts_node_ttfb?: number;
    e2e_latency?: number;
  };
  created_at?: number;
}

export interface LiveKitChatHistory {
  items: LiveKitChatItem[];
}

export interface LiveKitImportResult {
  transcript: Array<{ role: "agent" | "caller"; content: string }>;
  audioFeatures: AudioFeatures;
  metadata: {
    totalMessages: number;
    conversationDurationSeconds: number;
    agentInterruptions: number;
    userInterruptions: number;
  };
}

function mean(arr: number[]): number {
  if (arr.length === 0) return 0;
  return arr.reduce((sum, v) => sum + v, 0) / arr.length;
}

export function parseLiveKitChatHistory(
  chatHistory: LiveKitChatHistory
): LiveKitImportResult {
  const messages = chatHistory.items.filter(
    (item) => item.type === "message" && item.role && item.content
  );

  // Build transcript
  const transcript: Array<{ role: "agent" | "caller"; content: string }> = messages.map((msg) => ({
    role: msg.role === "assistant" ? ("agent" as const) : ("caller" as const),
    content: msg.content?.join(" ") || "",
  }));

  // Extract audio features from LiveKit metrics
  const agentMessages = messages.filter((m) => m.role === "assistant");
  const userMessages = messages.filter((m) => m.role === "user");

  // Calculate interruptions (directly from interrupted flag)
  let agentInterruptedCount = 0;
  let callerInterruptedCount = 0;

  messages.forEach((msg) => {
    if (msg.interrupted) {
      if (msg.role === "assistant") {
        agentInterruptedCount++;
      } else if (msg.role === "user") {
        callerInterruptedCount++;
      }
    }
  });

  // Calculate latencies from e2e_latency metrics
  const agentLatencies = agentMessages
    .map((m) => m.metrics?.e2e_latency)
    .filter((l): l is number => l !== undefined)
    .map((l) => l * 1000); // Convert to ms

  // Calculate speech duration
  const startTime =
    messages[0]?.metrics?.started_speaking_at || messages[0]?.created_at || 0;
  const endTime =
    messages[messages.length - 1]?.metrics?.stopped_speaking_at ||
    messages[messages.length - 1]?.created_at ||
    0;
  const conversationDurationSeconds = endTime - startTime;

  // Calculate total words for speech rate
  const totalWords = messages.reduce((sum, msg) => {
    const content = msg.content?.join(" ") || "";
    return sum + content.split(/\s+/).filter(Boolean).length;
  }, 0);
  const avgSpeechRate =
    conversationDurationSeconds > 0
      ? (totalWords / conversationDurationSeconds) * 60
      : 0;

  // Calculate turn durations
  const turnDurations = messages
    .map((m) => {
      const start = m.metrics?.started_speaking_at;
      const end = m.metrics?.stopped_speaking_at;
      if (start && end) {
        return (end - start) * 1000; // Convert to ms
      }
      return null;
    })
    .filter((d): d is number => d !== null);

  // Calculate confidence scores
  const allConfidences = messages
    .map((m) => m.transcript_confidence)
    .filter((c): c is number => c !== undefined);
  const averageConfidence = mean(allConfidences);

  const agentConfidences = agentMessages
    .map((m) => m.transcript_confidence)
    .filter((c): c is number => c !== undefined);
  const callerConfidences = userMessages
    .map((m) => m.transcript_confidence)
    .filter((c): c is number => c !== undefined);

  const agentConfidence = mean(agentConfidences);
  const callerConfidence = mean(callerConfidences);

  const lowConfidenceWordRatio =
    allConfidences.length > 0
      ? allConfidences.filter((c) => c < 0.7).length / allConfidences.length
      : 0;

  // Calculate per-turn latencies (gaps between turns)
  const perTurnLatencies: number[] = [];
  for (let i = 1; i < messages.length; i++) {
    const prevEnd = messages[i - 1].metrics?.stopped_speaking_at;
    const currStart = messages[i].metrics?.started_speaking_at;
    if (prevEnd && currStart) {
      const gap = (currStart - prevEnd) * 1000;
      perTurnLatencies.push(Math.max(0, gap));
    }
  }

  // Calculate overlaps (negative gaps = overlap)
  let totalOverlapMs = 0;
  for (let i = 1; i < messages.length; i++) {
    const prevEnd = messages[i - 1].metrics?.stopped_speaking_at;
    const currStart = messages[i].metrics?.started_speaking_at;
    if (prevEnd && currStart) {
      const gap = currStart - prevEnd;
      if (gap < 0) {
        totalOverlapMs += Math.abs(gap) * 1000;
      }
    }
  }

  // Calculate silence (positive gaps only)
  let totalSilenceMs = 0;
  for (let i = 1; i < messages.length; i++) {
    const prevEnd = messages[i - 1].metrics?.stopped_speaking_at;
    const currStart = messages[i].metrics?.started_speaking_at;
    if (prevEnd && currStart) {
      const gap = currStart - prevEnd;
      if (gap > 0) {
        totalSilenceMs += gap * 1000;
      }
    }
  }
  const silenceRatio =
    conversationDurationSeconds > 0
      ? totalSilenceMs / 1000 / conversationDurationSeconds
      : 0;

  const totalInterruptions = agentInterruptedCount + callerInterruptedCount;
  const interruptionRate = messages.length > 0 ? totalInterruptions / messages.length : 0;
  const agentInterruptionRate =
    agentMessages.length > 0 ? agentInterruptedCount / agentMessages.length : 0;

  const audioFeatures: AudioFeatures = {
    avgResponseLatencyMs: Math.round(mean(agentLatencies)),
    avgSpeechRate: Math.round(avgSpeechRate),
    silenceRatio: Math.round(silenceRatio * 100) / 100,
    overlapDurationMs: Math.round(totalOverlapMs),
    turnCount: messages.length,
    avgTurnDurationMs: Math.round(mean(turnDurations)),
    perTurnLatencies: perTurnLatencies.map((l) => Math.round(l)),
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

  return {
    transcript,
    audioFeatures,
    metadata: {
      totalMessages: messages.length,
      conversationDurationSeconds,
      agentInterruptions: agentInterruptedCount,
      userInterruptions: callerInterruptedCount,
    },
  };
}
