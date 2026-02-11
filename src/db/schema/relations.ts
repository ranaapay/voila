import { relations } from "drizzle-orm";
import { agents } from "./agents";
import { scenarios } from "./scenarios";
import { testRuns } from "./test-runs";
import { testRunScenarios } from "./test-run-scenarios";
import { conversations } from "./conversations";
import { evaluations } from "./evaluations";
import { evaluationScores } from "./evaluation-scores";
import { experiments } from "./experiments";
import { experimentRuns } from "./experiment-runs";
import { audioUploads } from "./audio-uploads";
import { livekitSessions } from "./livekit-sessions";
import { voiceTelemetry } from "./voice-telemetry";

export const agentsRelations = relations(agents, ({ many }) => ({
  testRuns: many(testRuns),
  conversations: many(conversations),
  livekitSessions: many(livekitSessions),
}));

export const scenariosRelations = relations(scenarios, ({ many }) => ({
  testRunScenarios: many(testRunScenarios),
  conversations: many(conversations),
  livekitSessions: many(livekitSessions),
}));

export const testRunsRelations = relations(testRuns, ({ one, many }) => ({
  agent: one(agents, {
    fields: [testRuns.agentId],
    references: [agents.id],
  }),
  testRunScenarios: many(testRunScenarios),
  conversations: many(conversations),
  evaluations: many(evaluations),
  experimentRuns: many(experimentRuns),
  livekitSessions: many(livekitSessions),
}));

export const testRunScenariosRelations = relations(
  testRunScenarios,
  ({ one }) => ({
    testRun: one(testRuns, {
      fields: [testRunScenarios.testRunId],
      references: [testRuns.id],
    }),
    scenario: one(scenarios, {
      fields: [testRunScenarios.scenarioId],
      references: [scenarios.id],
    }),
  })
);

export const conversationsRelations = relations(
  conversations,
  ({ one, many }) => ({
    testRun: one(testRuns, {
      fields: [conversations.testRunId],
      references: [testRuns.id],
    }),
    scenario: one(scenarios, {
      fields: [conversations.scenarioId],
      references: [scenarios.id],
    }),
    audioUpload: one(audioUploads, {
      fields: [conversations.audioUploadId],
      references: [audioUploads.id],
    }),
    agent: one(agents, {
      fields: [conversations.agentId],
      references: [agents.id],
    }),
    livekitSession: one(livekitSessions, {
      fields: [conversations.livekitSessionId],
      references: [livekitSessions.id],
    }),
    evaluations: many(evaluations),
  })
);

export const evaluationsRelations = relations(
  evaluations,
  ({ one, many }) => ({
    conversation: one(conversations, {
      fields: [evaluations.conversationId],
      references: [conversations.id],
    }),
    testRun: one(testRuns, {
      fields: [evaluations.testRunId],
      references: [testRuns.id],
    }),
    scores: many(evaluationScores),
  })
);

export const evaluationScoresRelations = relations(
  evaluationScores,
  ({ one }) => ({
    evaluation: one(evaluations, {
      fields: [evaluationScores.evaluationId],
      references: [evaluations.id],
    }),
  })
);

export const experimentsRelations = relations(experiments, ({ many }) => ({
  experimentRuns: many(experimentRuns),
}));

export const experimentRunsRelations = relations(
  experimentRuns,
  ({ one }) => ({
    experiment: one(experiments, {
      fields: [experimentRuns.experimentId],
      references: [experiments.id],
    }),
    testRun: one(testRuns, {
      fields: [experimentRuns.testRunId],
      references: [testRuns.id],
    }),
  })
);

export const audioUploadsRelations = relations(audioUploads, ({ many }) => ({
  conversations: many(conversations),
}));

export const livekitSessionsRelations = relations(
  livekitSessions,
  ({ one, many }) => ({
    testRun: one(testRuns, {
      fields: [livekitSessions.testRunId],
      references: [testRuns.id],
    }),
    scenario: one(scenarios, {
      fields: [livekitSessions.scenarioId],
      references: [scenarios.id],
    }),
    agent: one(agents, {
      fields: [livekitSessions.agentId],
      references: [agents.id],
    }),
    conversation: one(conversations, {
      fields: [livekitSessions.conversationId],
      references: [conversations.id],
    }),
    voiceTelemetry: one(voiceTelemetry),
  })
);

export const voiceTelemetryRelations = relations(
  voiceTelemetry,
  ({ one }) => ({
    session: one(livekitSessions, {
      fields: [voiceTelemetry.sessionId],
      references: [livekitSessions.id],
    }),
  })
);
