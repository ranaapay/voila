// Session management
export {
  createSession,
  getSession,
  getSessionStatus,
  updateSessionStatus,
  setCallerAgentProcessId,
  appendTranscriptTurn,
  linkConversation,
  cleanupSession,
  getActiveSessions,
  getSessionsForTestRun,
  getCallerToken,
  type CreateSessionParams,
  type CreateSessionResult,
  type SessionStatus,
} from "./session-manager";

// Session orchestration
export {
  startVoiceTest,
  markSessionConnecting,
  markSessionActive,
  endVoiceTest,
  failVoiceTest,
  stopVoiceTest,
  handleSessionTimeout,
  checkMaxTurns,
  type StartVoiceTestParams,
  type StartVoiceTestResult,
} from "./orchestrator";

// Caller agent spawner
export {
  spawnCallerAgent,
  killCallerAgent,
  isAgentRunning,
  getActiveAgentCount,
  cleanupAllAgents,
  getSpawnMode,
  type SpawnMode,
  type SpawnParams,
  type SpawnResult,
} from "./caller-agent-spawner";

// Post-conversation processor
export {
  processCompletedSession,
  processFailedSession,
  type ProcessingResult,
} from "./processor";

// Cost tracking
export {
  calculateVoiceSessionCost,
  estimateVoiceTestCost,
  formatCostBreakdown,
  compareVoiceVsSimulationCost,
  type VoiceSessionCost,
  type CostBreakdown,
} from "./cost-tracker";
