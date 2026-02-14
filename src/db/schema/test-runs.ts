import { sqliteTable, text, integer, real, index } from "drizzle-orm/sqlite-core";
import { agents } from "./agents";
import { agentVersions } from "./agent-versions";

export const testRuns = sqliteTable("test_runs", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  agentId: text("agent_id")
    .notNull()
    .references(() => agents.id, { onDelete: "cascade" }),
  agentVersionId: text("agent_version_id").references(() => agentVersions.id, { onDelete: "set null" }),
  mode: text("mode", { enum: ["simulation", "voice"] })
    .notNull()
    .default("simulation"),
  livekitAgentName: text("livekit_agent_name"),
  status: text("status", {
    enum: ["pending", "running", "completed", "failed"],
  })
    .notNull()
    .default("pending"),
  totalConversations: integer("total_conversations").notNull().default(0),
  completedConversations: integer("completed_conversations")
    .notNull()
    .default(0),
  aggregateScore: real("aggregate_score"),
  totalTokensUsed: integer("total_tokens_used").notNull().default(0),
  totalCostCents: real("total_cost_cents").notNull().default(0),
  systemPromptSnapshot: text("system_prompt_snapshot"),
  scoreStdDev: real("score_std_dev"),
  conversationScores: text("conversation_scores", { mode: "json" }).$type<number[]>(),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
}, (table) => ([
  index("test_runs_agent_id_idx").on(table.agentId),
  index("test_runs_status_idx").on(table.status),
  index("test_runs_created_at_idx").on(table.createdAt),
]));
