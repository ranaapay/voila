import { sqliteTable, text, integer, real, index } from "drizzle-orm/sqlite-core";
import { conversations } from "./conversations";
import { testRuns } from "./test-runs";

export const evaluations = sqliteTable("evaluations", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  conversationId: text("conversation_id")
    .notNull()
    .references(() => conversations.id, { onDelete: "cascade" }),
  testRunId: text("test_run_id").references(() => testRuns.id, {
    onDelete: "cascade",
  }),
  status: text("status", {
    enum: ["pending", "running", "completed", "failed"],
  })
    .notNull()
    .default("pending"),
  overallScore: real("overall_score"),
  passFail: integer("pass_fail", { mode: "boolean" }),
  costCents: real("cost_cents").notNull().default(0),
  tokensUsed: integer("tokens_used").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
}, (table) => ([
  index("evaluations_conversation_id_idx").on(table.conversationId),
  index("evaluations_test_run_id_idx").on(table.testRunId),
]));
