import { sqliteTable, text, integer, real, index } from "drizzle-orm/sqlite-core";
import { testRuns } from "./test-runs";
import { scenarios } from "./scenarios";
import { agents } from "./agents";

export interface TranscriptTurn {
  role: "caller" | "agent";
  content: string;
  tokensUsed?: number;
  timestamp?: string;
}

export const conversations = sqliteTable("conversations", {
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
  source: text("source", { enum: ["simulation", "import"] })
    .notNull()
    .default("simulation"),
  metadata: text("metadata", { mode: "json" }).$type<{
    externalId?: string;
    tags?: string[];
  }>(),
  status: text("status", {
    enum: ["pending", "running", "completed", "failed"],
  })
    .notNull()
    .default("pending"),
  turnCount: integer("turn_count").notNull().default(0),
  stopReason: text("stop_reason"),
  transcript: text("transcript", { mode: "json" })
    .$type<TranscriptTurn[]>()
    .default([]),
  tokensUsed: integer("tokens_used").notNull().default(0),
  costCents: real("cost_cents").notNull().default(0),
  durationMs: integer("duration_ms"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
}, (table) => ([
  index("conversations_test_run_id_idx").on(table.testRunId),
  index("conversations_source_idx").on(table.source),
  index("conversations_agent_id_idx").on(table.agentId),
  index("conversations_created_at_idx").on(table.createdAt),
]));
