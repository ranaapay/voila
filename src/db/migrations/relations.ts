import { relations } from "drizzle-orm/relations";
import { evaluations, evaluationScores, testRuns, conversations, experimentRuns, experiments, scenarios, testRunScenarios, agents, audioUploads } from "./schema";

export const evaluationScoresRelations = relations(evaluationScores, ({one}) => ({
	evaluation: one(evaluations, {
		fields: [evaluationScores.evaluationId],
		references: [evaluations.id]
	}),
}));

export const evaluationsRelations = relations(evaluations, ({one, many}) => ({
	evaluationScores: many(evaluationScores),
	testRun: one(testRuns, {
		fields: [evaluations.testRunId],
		references: [testRuns.id]
	}),
	conversation: one(conversations, {
		fields: [evaluations.conversationId],
		references: [conversations.id]
	}),
}));

export const testRunsRelations = relations(testRuns, ({one, many}) => ({
	evaluations: many(evaluations),
	experimentRuns: many(experimentRuns),
	testRunScenarios: many(testRunScenarios),
	agent: one(agents, {
		fields: [testRuns.agentId],
		references: [agents.id]
	}),
	conversations: many(conversations),
}));

export const conversationsRelations = relations(conversations, ({one, many}) => ({
	evaluations: many(evaluations),
	audioUpload: one(audioUploads, {
		fields: [conversations.audioUploadId],
		references: [audioUploads.id]
	}),
	agent: one(agents, {
		fields: [conversations.agentId],
		references: [agents.id]
	}),
	scenario: one(scenarios, {
		fields: [conversations.scenarioId],
		references: [scenarios.id]
	}),
	testRun: one(testRuns, {
		fields: [conversations.testRunId],
		references: [testRuns.id]
	}),
}));

export const experimentRunsRelations = relations(experimentRuns, ({one}) => ({
	testRun: one(testRuns, {
		fields: [experimentRuns.testRunId],
		references: [testRuns.id]
	}),
	experiment: one(experiments, {
		fields: [experimentRuns.experimentId],
		references: [experiments.id]
	}),
}));

export const experimentsRelations = relations(experiments, ({many}) => ({
	experimentRuns: many(experimentRuns),
}));

export const testRunScenariosRelations = relations(testRunScenarios, ({one}) => ({
	scenario: one(scenarios, {
		fields: [testRunScenarios.scenarioId],
		references: [scenarios.id]
	}),
	testRun: one(testRuns, {
		fields: [testRunScenarios.testRunId],
		references: [testRuns.id]
	}),
}));

export const scenariosRelations = relations(scenarios, ({many}) => ({
	testRunScenarios: many(testRunScenarios),
	conversations: many(conversations),
}));

export const agentsRelations = relations(agents, ({many}) => ({
	testRuns: many(testRuns),
	conversations: many(conversations),
}));

export const audioUploadsRelations = relations(audioUploads, ({many}) => ({
	conversations: many(conversations),
}));