import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";
import { testRuns } from "./test-runs";
import { scenarios } from "./scenarios";
import { agents } from "./agents";

export interface LiveTranscriptTurn {
  role: "caller" | "agent";
  content: string;
  timestamp: string;
}

export const livekitSessions = sqliteTable("livekit_sessions", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  testRunId: text("test_run_id").references(() => testRuns.id, {
    onDelete: "cascade",
  }),
  scenarioId: text("scenario_id").references(() => scenarios.id, {
    onDelete: "cascade",
  }),
  agentId: text("agent_id").references(() => agents.id, {
    onDelete: "set null",
  }),
  roomName: text("room_name").notNull(),
  roomSid: text("room_sid"),
  status: text("status", {
    enum: ["pending", "connecting", "active", "ended", "failed"],
  })
    .notNull()
    .default("pending"),
  agentConnectionUrl: text("agent_connection_url"),
  agentToken: text("agent_token"),
  callerAgentProcessId: text("caller_agent_process_id"),
  // Dispatch info for debugging
  dispatchedAgentName: text("dispatched_agent_name"),
  dispatchId: text("dispatch_id"),
  dispatchError: text("dispatch_error"),
  // Caller agent spawn info
  callerAgentSpawned: integer("caller_agent_spawned", { mode: "boolean" }),
  callerAgentError: text("caller_agent_error"),
  liveTranscript: text("live_transcript", { mode: "json" })
    .$type<LiveTranscriptTurn[]>()
    .default([]),
  turnCount: integer("turn_count").notNull().default(0),
  durationMs: integer("duration_ms"),
  // Reference to conversation created after session ends (no FK to avoid circular import)
  conversationId: text("conversation_id"),
  errorMessage: text("error_message"),
  // Track egress info (for STT streaming and post-processing)
  egressIds: text("egress_ids", { mode: "json" })
    .$type<string[]>()
    .default([]),
  // R2 key for the composite room recording (set after egress completes)
  egressAudioKey: text("egress_audio_key"),
  // Room composite egress recording URL (merged audio of all participants)
  recordingUrl: text("recording_url"),
  startedAt: integer("started_at", { mode: "timestamp" }),
  endedAt: integer("ended_at", { mode: "timestamp" }),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
}, (table) => ([
  index("livekit_sessions_test_run_id_idx").on(table.testRunId),
  index("livekit_sessions_status_idx").on(table.status),
  index("livekit_sessions_room_name_idx").on(table.roomName),
  index("livekit_sessions_conversation_id_idx").on(table.conversationId),
]));
