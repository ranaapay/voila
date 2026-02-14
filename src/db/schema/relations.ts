import { relations } from "drizzle-orm";
import { agents } from "./agents";
import { agentVersions } from "./agent-versions";
import { scenarios } from "./scenarios";
import { testRuns } from "./test-runs";
import { testRunScenarios } from "./test-run-scenarios";
import { conversations } from "./conversations";
import { evaluations } from "./evaluations";
import { evaluationScores } from "./evaluation-scores";
import { audioUploads } from "./audio-uploads";
import { livekitSessions } from "./livekit-sessions";
import { voiceTelemetry } from "./voice-telemetry";

export const agentsRelations = relations(agents, ({ many }) => ({
  testRuns: many(testRuns),
  conversations: many(conversations),
  scenarios: many(scenarios),
  versions: many(agentVersions),
  livekitSessions: many(livekitSessions),
}));

export const agentVersionsRelations = relations(agentVersions, ({ one, many }) => ({
  agent: one(agents, {
    fields: [agentVersions.agentId],
    references: [agents.id],
  }),
  testRuns: many(testRuns),
}));

export const scenariosRelations = relations(scenarios, ({ one, many }) => ({
  agent: one(agents, {
    fields: [scenarios.agentId],
    references: [agents.id],
  }),
  testRunScenarios: many(testRunScenarios),
  conversations: many(conversations),
  livekitSessions: many(livekitSessions),
}));

export const testRunsRelations = relations(testRuns, ({ one, many }) => ({
  agent: one(agents, {
    fields: [testRuns.agentId],
    references: [agents.id],
  }),
  agentVersion: one(agentVersions, {
    fields: [testRuns.agentVersionId],
    references: [agentVersions.id],
  }),
  testRunScenarios: many(testRunScenarios),
  conversations: many(conversations),
  evaluations: many(evaluations),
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

export const audioUploadsRelations = relations(audioUploads, ({ many }) => ({
  conversations: many(conversations),
}));

export const livekitSessionsRelations = relations(
  livekitSessions,
  ({ one }) => ({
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
