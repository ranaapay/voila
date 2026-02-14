import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const metrics = sqliteTable("metrics", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull().unique(),
  description: text("description"),
  rubric: text("rubric").notNull(),
  scoreRange: integer("score_range").notNull().default(10),
  category: text("category", { enum: ["content", "voice"] })
    .notNull()
    .default("content"),
  isDefault: integer("is_default", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});
