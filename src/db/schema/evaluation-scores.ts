import { sqliteTable, text, integer, real, index } from "drizzle-orm/sqlite-core";
import { evaluations } from "./evaluations";

export const evaluationScores = sqliteTable("evaluation_scores", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  evaluationId: text("evaluation_id")
    .notNull()
    .references(() => evaluations.id, { onDelete: "cascade" }),
  metricName: text("metric_name").notNull(),
  score: real("score").notNull(),
  reasoning: text("reasoning"),
  maxScore: integer("max_score").notNull().default(10),
}, (table) => ([
  index("evaluation_scores_evaluation_id_idx").on(table.evaluationId),
]));
