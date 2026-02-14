import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";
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

  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
}, (table) => ([
  index("voice_telemetry_session_idx").on(table.sessionId),
]));
