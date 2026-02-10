import { db } from "@/db";
import { testRuns } from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  createSession,
  updateSessionStatus,
  cleanupSession,
  getSession,
  type CreateSessionResult,
} from "./session-manager";
import type { DispatchResult } from "@/lib/livekit/room-manager";
import {
  processCompletedSession,
  processFailedSession,
} from "./processor";

export interface StartVoiceTestParams {
  testRunId: string;
  scenarioId: string;
  agentId: string;
}

export interface StartVoiceTestResult extends CreateSessionResult {
  testRunId: string;
  scenarioId: string;
  dispatch: DispatchResult;
}

/**
 * Start a voice test session
 * Creates the LiveKit room and session record, returns credentials for the agent
 */
export async function startVoiceTest(
  params: StartVoiceTestParams
): Promise<StartVoiceTestResult> {
  // Validate test run exists and is in voice mode
  const run = await db.query.testRuns.findFirst({
    where: eq(testRuns.id, params.testRunId),
  });

  if (!run) {
    throw new Error(`Test run not found: ${params.testRunId}`);
  }

  if (run.mode !== "voice") {
    throw new Error(
      `Test run ${params.testRunId} is not in voice mode (mode: ${run.mode})`
    );
  }

  // Create the session
  const sessionResult = await createSession(params);

  return {
    ...sessionResult,
    testRunId: params.testRunId,
    scenarioId: params.scenarioId,
  };
}

/**
 * Mark session as connecting (caller agent is joining)
 */
export async function markSessionConnecting(sessionId: string): Promise<void> {
  await updateSessionStatus(sessionId, "connecting");
}

/**
 * Mark session as active (conversation started)
 */
export async function markSessionActive(sessionId: string): Promise<void> {
  await updateSessionStatus(sessionId, "active");
}

/**
 * End a voice test session
 * Creates conversation record, triggers evaluation, and cleans up
 */
export async function endVoiceTest(
  sessionId: string,
  options: {
    stopReason?: string;
    triggerEvaluation?: boolean;
  } = {}
): Promise<{ conversationId: string }> {
  const { triggerEvaluation = true } = options;

  const session = await getSession(sessionId);
  if (!session) {
    throw new Error(`Session not found: ${sessionId}`);
  }

  // Update session status to ended
  await updateSessionStatus(sessionId, "ended");

  // Cleanup LiveKit room first
  await cleanupSession(sessionId);

  if (triggerEvaluation) {
    // Process the session: create conversation, run evaluation, save results
    // This runs synchronously to ensure we have the conversation ID to return
    const result = await processCompletedSession(sessionId);
    console.log(
      `[Orchestrator] Session processed - Score: ${result.overallScore}, Pass: ${result.passFail}`
    );
    return { conversationId: result.conversationId };
  } else {
    // Just mark as completed without evaluation
    const result = await processFailedSession(sessionId, "skipped_evaluation");
    return { conversationId: result.conversationId };
  }
}

/**
 * Mark a session as failed
 */
export async function failVoiceTest(
  sessionId: string,
  error: string
): Promise<{ conversationId: string }> {
  await updateSessionStatus(sessionId, "failed", error);
  await cleanupSession(sessionId);

  // Create a failed conversation record
  const result = await processFailedSession(sessionId, error);
  return result;
}

/**
 * Stop a voice test session manually
 */
export async function stopVoiceTest(
  sessionId: string
): Promise<{ conversationId: string }> {
  return endVoiceTest(sessionId, {
    stopReason: "manual_stop",
    triggerEvaluation: true,
  });
}

/**
 * Handle timeout for a session
 */
export async function handleSessionTimeout(
  sessionId: string
): Promise<{ conversationId: string }> {
  return endVoiceTest(sessionId, {
    stopReason: "timeout",
    triggerEvaluation: true,
  });
}

/**
 * Check if a session should end based on turn count
 */
export async function checkMaxTurns(
  sessionId: string,
  maxTurns: number
): Promise<boolean> {
  const session = await getSession(sessionId);
  if (!session) return false;

  return session.turnCount >= maxTurns;
}
