import { sqliteTable, AnySQLiteColumn, text, real, integer, foreignKey, uniqueIndex, index } from "drizzle-orm/sqlite-core"
  import { sql } from "drizzle-orm"

export const agents = sqliteTable("agents", {
	id: text().primaryKey().notNull(),
	name: text().notNull(),
	description: text(),
	systemPrompt: text("system_prompt").notNull(),
	model: text().default("gpt-4o").notNull(),
	toolsConfig: text("tools_config"),
	temperature: real().default(0.7),
	createdAt: integer("created_at").notNull(),
	updatedAt: integer("updated_at").notNull(),
	passThreshold: real("pass_threshold").default(6),
});

export const audioUploads = sqliteTable("audio_uploads", {
	id: text().primaryKey().notNull(),
	filePath: text("file_path").notNull(),
	fileName: text("file_name").notNull(),
	fileSize: integer("file_size").notNull(),
	durationMs: integer("duration_ms"),
	mimeType: text("mime_type").notNull(),
	status: text().default("pending").notNull(),
	deepgramResult: text("deepgram_result"),
	errorMessage: text("error_message"),
	createdAt: integer("created_at").notNull(),
});

export const evaluationScores = sqliteTable("evaluation_scores", {
	id: text().primaryKey().notNull(),
	evaluationId: text("evaluation_id").notNull().references(() => evaluations.id, { onDelete: "cascade" } ),
	metricName: text("metric_name").notNull(),
	score: real().notNull(),
	reasoning: text(),
	maxScore: integer("max_score").default(10).notNull(),
});

export const evaluations = sqliteTable("evaluations", {
	id: text().primaryKey().notNull(),
	conversationId: text("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" } ),
	testRunId: text("test_run_id").references(() => testRuns.id, { onDelete: "cascade" } ),
	status: text().default("pending").notNull(),
	overallScore: real("overall_score"),
	passFail: integer("pass_fail"),
	createdAt: integer("created_at").notNull(),
});

export const experimentRuns = sqliteTable("experiment_runs", {
	id: text().primaryKey().notNull(),
	experimentId: text("experiment_id").notNull().references(() => experiments.id, { onDelete: "cascade" } ),
	testRunId: text("test_run_id").notNull().references(() => testRuns.id, { onDelete: "cascade" } ),
});

export const experiments = sqliteTable("experiments", {
	id: text().primaryKey().notNull(),
	name: text().notNull(),
	description: text(),
	createdAt: integer("created_at").notNull(),
	updatedAt: integer("updated_at").notNull(),
});

export const metrics = sqliteTable("metrics", {
	id: text().primaryKey().notNull(),
	name: text().notNull(),
	description: text(),
	rubric: text().notNull(),
	scoreRange: integer("score_range").default(10).notNull(),
	category: text().default("content").notNull(),
	isDefault: integer("is_default").default(0).notNull(),
	createdAt: integer("created_at").notNull(),
},
(table) => [
	uniqueIndex("metrics_name_unique").on(table.name),
]);

export const scenarios = sqliteTable("scenarios", {
	id: text().primaryKey().notNull(),
	name: text().notNull(),
	description: text(),
	personaDescription: text("persona_description").notNull(),
	goal: text().notNull(),
	successCriteria: text("success_criteria"),
	initialMessage: text("initial_message"),
	maxTurns: integer("max_turns").default(20).notNull(),
	tags: text().default("[]"),
	createdAt: integer("created_at").notNull(),
	updatedAt: integer("updated_at").notNull(),
});

export const testRunScenarios = sqliteTable("test_run_scenarios", {
	id: text().primaryKey().notNull(),
	testRunId: text("test_run_id").notNull().references(() => testRuns.id, { onDelete: "cascade" } ),
	scenarioId: text("scenario_id").notNull().references(() => scenarios.id, { onDelete: "cascade" } ),
});

export const testRuns = sqliteTable("test_runs", {
	id: text().primaryKey().notNull(),
	name: text().notNull(),
	agentId: text("agent_id").notNull().references(() => agents.id, { onDelete: "cascade" } ),
	status: text().default("pending").notNull(),
	totalConversations: integer("total_conversations").default(0).notNull(),
	completedConversations: integer("completed_conversations").default(0).notNull(),
	aggregateScore: real("aggregate_score"),
	totalTokensUsed: integer("total_tokens_used").default(0).notNull(),
	totalCostCents: real("total_cost_cents").notNull(),
	createdAt: integer("created_at").notNull(),
	updatedAt: integer("updated_at").notNull(),
});

export const conversations = sqliteTable("conversations", {
	id: text().primaryKey().notNull(),
	testRunId: text("test_run_id").references(() => testRuns.id, { onDelete: "cascade" } ),
	scenarioId: text("scenario_id").references(() => scenarios.id, { onDelete: "cascade" } ),
	agentId: text("agent_id").references(() => agents.id, { onDelete: "set null" } ),
	audioUploadId: text("audio_upload_id").references(() => audioUploads.id, { onDelete: "set null" } ),
	source: text().default("simulation").notNull(),
	metadata: text(),
	audioFeatures: text("audio_features"),
	status: text().default("pending").notNull(),
	turnCount: integer("turn_count").default(0).notNull(),
	stopReason: text("stop_reason"),
	transcript: text().default("[]"),
	tokensUsed: integer("tokens_used").default(0).notNull(),
	costCents: real("cost_cents").notNull(),
	durationMs: integer("duration_ms"),
	createdAt: integer("created_at").notNull(),
},
(table) => [
	index("conversations_created_at_idx").on(table.createdAt),
	index("conversations_audio_upload_id_idx").on(table.audioUploadId),
	index("conversations_agent_id_idx").on(table.agentId),
	index("conversations_source_idx").on(table.source),
	index("conversations_test_run_id_idx").on(table.testRunId),
]);

