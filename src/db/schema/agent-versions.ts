import { sqliteTable, text, integer, real, index } from "drizzle-orm/sqlite-core";
import { agents } from "./agents";

export const agentVersions = sqliteTable("agent_versions", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  agentId: text("agent_id")
    .notNull()
    .references(() => agents.id, { onDelete: "cascade" }),
  version: integer("version").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  systemPrompt: text("system_prompt").notNull(),
  model: text("model").notNull(),
  toolsConfig: text("tools_config", { mode: "json" }),
  temperature: real("temperature"),
  passThreshold: real("pass_threshold"),
  changeNote: text("change_note"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
}, (table) => ([
  index("agent_versions_agent_id_idx").on(table.agentId),
  index("agent_versions_agent_id_version_idx").on(table.agentId, table.version),
]));
