import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { agents } from "./agents";

export const scenarios = sqliteTable("scenarios", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  agentId: text("agent_id").references(() => agents.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  personaDescription: text("persona_description").notNull(),
  goal: text("goal").notNull(),
  successCriteria: text("success_criteria"),
  initialMessage: text("initial_message"),
  maxTurns: integer("max_turns").notNull().default(20),
  tags: text("tags", { mode: "json" }).$type<string[]>().default([]),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});
