import { sqliteTable, text, index } from "drizzle-orm/sqlite-core";
import { testRuns } from "./test-runs";
import { scenarios } from "./scenarios";

export const testRunScenarios = sqliteTable("test_run_scenarios", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  testRunId: text("test_run_id")
    .notNull()
    .references(() => testRuns.id, { onDelete: "cascade" }),
  scenarioId: text("scenario_id")
    .notNull()
    .references(() => scenarios.id, { onDelete: "cascade" }),
}, (table) => ([
  index("test_run_scenarios_test_run_id_idx").on(table.testRunId),
]));
