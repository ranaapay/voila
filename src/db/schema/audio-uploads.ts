import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export interface DeepgramResult {
  words: Array<{
    word: string;
    start: number;
    end: number;
    speaker: number;
    confidence: number;
  }>;
  utterances: Array<{
    speaker: number;
    start: number;
    end: number;
    transcript: string;
  }>;
  durationSeconds: number;
  sentiments?: Array<{
    speaker: number;
    start: number;
    end: number;
    sentiment: "positive" | "negative" | "neutral";
    sentimentScore: number; // -1.0 to 1.0
  }>;
}

export const audioUploads = sqliteTable("audio_uploads", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  filePath: text("file_path").notNull(),
  fileName: text("file_name").notNull(),
  fileSize: integer("file_size").notNull(),
  durationMs: integer("duration_ms"),
  mimeType: text("mime_type").notNull(),
  status: text("status", {
    enum: ["pending", "processing", "completed", "failed"],
  })
    .notNull()
    .default("pending"),
  deepgramResult: text("deepgram_result", { mode: "json" }).$type<DeepgramResult>(),
  errorMessage: text("error_message"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type InsertAudioUpload = typeof audioUploads.$inferInsert;
export type SelectAudioUpload = typeof audioUploads.$inferSelect;
