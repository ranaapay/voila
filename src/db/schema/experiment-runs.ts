import { sqliteTable, text, index } from "drizzle-orm/sqlite-core";
import { experiments } from "./experiments";
import { testRuns } from "./test-runs";

export const experimentRuns = sqliteTable("experiment_runs", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  experimentId: text("experiment_id")
    .notNull()
    .references(() => experiments.id, { onDelete: "cascade" }),
  testRunId: text("test_run_id")
    .notNull()
    .references(() => testRuns.id, { onDelete: "cascade" }),
}, (table) => ([
  index("experiment_runs_experiment_id_idx").on(table.experimentId),
]));
