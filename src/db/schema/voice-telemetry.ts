import { sqliteTable, text, integer, real, index } from "drizzle-orm/sqlite-core";
import { livekitSessions } from "./livekit-sessions";
import type { VoilaScoreResult } from "@/lib/evaluation/voila-score";

/**
 * Per-turn telemetry data collected during a realtime voice session.
 * All timestamps are in milliseconds since session start.
 */
export interface TurnTelemetry {
  // Identity
  turnIndex: number;
  speaker: "caller" | "agent";

  // === Timestamps (ms since session start) ===

  // Speech detection
  vadStartMs: number;
  vadEndMs: number;

  // Speech-to-text
  sttStartMs: number;
  sttEndMs: number;

  // LLM response (only for responding party)
  llmStartMs: number;
  llmFirstTokenMs: number;
  llmEndMs: number;

  // Text-to-speech (only for responding party)
  ttsStartMs: number;
  ttsFirstChunkMs: number;
  ttsEndMs: number;

  // Playback (only for responding party)
  playbackStartMs: number;
  playbackEndMs: number;

  // === Calculated Latencies (ms) ===

  speechDurationMs: number;
  sttLatencyMs: number;
  llmLatencyMs: number;
  llmTtftMs: number;
  ttsLatencyMs: number;
  totalResponseMs: number;

  // === Content ===

  transcript: string;
  transcriptConfidence: number;
  responseText: string;
  responseTokens: number;

  // === Turn Coordination ===

  overlapWithPrevMs: number;
  gapFromPrevMs: number;
  wasInterruption: boolean;

  // === Error Tracking ===

  errors?: {
    stt?: { message: string; code?: string; timestamp: number };
    llm?: { message: string; code?: string; timestamp: number };
    tts?: { message: string; code?: string; timestamp: number };
  };
  retryCount?: number;
  retrySucceeded?: boolean;
}

/**
 * Aggregated session telemetry, calculated when session ends.
 */
export interface SessionTelemetry {
  // Latency distribution
  avgResponseMs: number;
  p50ResponseMs: number;
  p95ResponseMs: number;
  maxResponseMs: number;
  minResponseMs: number;

  // Component latencies
  avgSttMs: number;
  avgLlmMs: number;
  avgLlmTtftMs: number;
  avgTtsMs: number;

  // Turn statistics
  totalTurns: number;
  callerTurns: number;
  agentTurns: number;

  // Conversation quality
  totalOverlapMs: number;
  overlapCount: number;
  interruptionCount: number;
  avgGapMs: number;

  // Transcript quality
  avgTranscriptConfidence: number;

  // Session info
  totalDurationMs: number;
  totalSpeechMs: number;
  totalSilenceMs: number;

  // Error rates
  totalErrors: number;
  sttErrorRate: number;    // failed STT calls / total turns
  llmErrorRate: number;    // failed LLM calls / total turns
  ttsErrorRate: number;    // failed TTS calls / total turns

  // === Voice Quality Metrics (Phase 2) ===

  // Prosody metrics
  callerSpeakingRate?: number;  // words per minute
  agentSpeakingRate?: number;   // words per minute
  avgPauseDurationMs?: number;  // average pause between turns
  pauseFrequency?: number;      // pauses per minute
  longPauseCount?: number;      // pauses > 2 seconds

  // Sentiment (from transcript analysis or Deepgram)
  callerSentiment?: {
    positive: number;  // 0-1 score
    negative: number;  // 0-1 score
    neutral: number;   // 0-1 score
    overall: "positive" | "negative" | "neutral";
  };
  agentSentiment?: {
    positive: number;
    negative: number;
    neutral: number;
    overall: "positive" | "negative" | "neutral";
  };

  // === Per-Speaker Metrics (FIX 2: Complete Per-Speaker Analysis) ===

  // Timing - Per-Speaker Response Times
  callerAvgResponseMs?: number;
  callerP50ResponseMs?: number;
  callerP95ResponseMs?: number;
  callerMaxResponseMs?: number;
  callerMinResponseMs?: number;
  callerAvgSttMs?: number;

  agentAvgResponseMs?: number;
  agentP50ResponseMs?: number;
  agentP95ResponseMs?: number;
  agentMaxResponseMs?: number;
  agentMinResponseMs?: number;
  agentAvgSttMs?: number;
  callerAvgLlmMs?: number;
  callerAvgLlmTtftMs?: number;
  callerAvgTtsMs?: number;

  agentAvgLlmMs?: number;
  agentAvgLlmTtftMs?: number;
  agentAvgTtsMs?: number;

  // Speech - Per-Speaker Durations
  callerSpeechMs?: number;
  callerSilenceMs?: number;
  callerAvgTurnDurationMs?: number;

  agentSpeechMs?: number;
  agentSilenceMs?: number;
  agentAvgTurnDurationMs?: number;

  // Quality - Per-Speaker Confidence
  callerAvgConfidence?: number;
  callerLowConfidenceWordRatio?: number;

  agentAvgConfidence?: number;
  agentLowConfidenceWordRatio?: number;

  // Interruptions - Per-Speaker Overlap
  callerInterruptedCount?: number;      // Times caller was cut off
  callerInterruptionCount?: number;     // Times caller interrupted agent
  callerInitiatedOverlapMs?: number;
  callerInitiatedOverlapCount?: number;
  callerInterruptionRate?: number;

  agentInterruptedCount?: number;       // Times agent was cut off
  agentInterruptionCount?: number;      // Times agent interrupted caller
  agentInitiatedOverlapMs?: number;
  agentInitiatedOverlapCount?: number;
  agentInterruptionRate?: number;

  // Voice Quality - Per-Speaker Pauses
  callerAvgPauseDurationMs?: number;
  callerPauseFrequency?: number;
  callerLongPauseCount?: number;

  agentAvgPauseDurationMs?: number;
  agentPauseFrequency?: number;
  agentLongPauseCount?: number;
}

export const voiceTelemetry = sqliteTable("voice_telemetry", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),

  sessionId: text("session_id")
    .notNull()
    .references(() => livekitSessions.id, { onDelete: "cascade" }),

  // Per-turn data (array of TurnTelemetry)
  turnTelemetry: text("turn_telemetry", { mode: "json" })
    .$type<TurnTelemetry[]>()
    .default([]),

  // Session summary (calculated at end)
  sessionTelemetry: text("session_telemetry", { mode: "json" })
    .$type<SessionTelemetry | null>()
    .default(null),

  // Voila score (calculated after evaluation)
  voilaScore: text("voila_score", { mode: "json" })
    .$type<VoilaScoreResult | null>()
    .default(null),

  // Session timing synchronization (for timeline alignment)
  sessionStartReference: real("session_start_reference"),  // Wall-clock time of true session start (first agent to report)
  sessionStartAgent: text("session_start_agent"),          // Which agent reported first ("caller_agent" or "support_agent")

  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
}, (table) => ([
  index("voice_telemetry_session_idx").on(table.sessionId),
]));
