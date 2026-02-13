import { db } from "@/db";
import { testRuns, livekitSessions } from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  createSession,
  updateSessionStatus,
  cleanupSession,
  getSession,
  type CreateSessionResult,
} from "./session-manager";
import type { DispatchResult } from "@/lib/livekit/room-manager";
import { sendShutdownSignal } from "@/lib/livekit/room-manager";
import {
  stopEgressAndGetResult,
  isEgressStorageConfigured,
  startRoomCompositeAudioEgress,
} from "@/lib/livekit/egress-client";
import {
  processCompletedSession,
  processFailedSession,
} from "./processor";

/**
 * Signal agents to save recordings and shut down gracefully.
 * Sends a SHUTDOWN data message while the room is still alive,
 * giving agents time to upload to Cloudinary before the room is deleted.
 */
async function signalAgentsToSave(sessionId: string): Promise<void> {
  const session = await getSession(sessionId);
  if (!session?.roomName) return;

  try {
    await sendShutdownSignal(session.roomName);
    console.log(`[Orchestrator] Sent SHUTDOWN signal to room ${session.roomName}`);
  } catch (err) {
    console.warn(`[Orchestrator] Failed to send SHUTDOWN signal:`, err);
  }
}

/**
 * Stop the room composite egress and save the recording URL to the session.
 */
async function stopCompositeEgressAndSaveUrl(sessionId: string): Promise<void> {
  if (!isEgressStorageConfigured()) return;

  const session = await getSession(sessionId);
  const egressIds = (session?.egressIds as string[]) || [];
  if (egressIds.length === 0) return;

  for (const egressId of egressIds) {
    try {
      const info = await stopEgressAndGetResult(egressId);
      if (info.fileResults.length > 0) {
        const key = info.fileResults[0].filename;
        const publicBase = process.env.EGRESS_R2_PUBLIC_URL || "";
        const recordingUrl = publicBase ? `${publicBase}/${key}` : key;

        await db
          .update(livekitSessions)
          .set({ recordingUrl, egressIds: [] })
          .where(eq(livekitSessions.id, sessionId));

        console.log(`[Orchestrator] Recording URL saved: ${recordingUrl}`);
      }
    } catch (err) {
      console.warn(`[Orchestrator] Failed to stop egress ${egressId}:`, err);
    }
  }
}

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

  // Start egress recording in background (non-blocking so agents dispatch faster)
  if (isEgressStorageConfigured()) {
    startRoomCompositeAudioEgress(
      sessionResult.roomName,
      sessionResult.sessionId
    ).then(async (egressResult) => {
      if (egressResult?.egressId) {
        await db
          .update(livekitSessions)
          .set({ egressIds: [egressResult.egressId] })
          .where(eq(livekitSessions.id, sessionResult.sessionId));
        console.log(`[Orchestrator] Egress started: ${egressResult.egressId}`);
      }
    }).catch((err) => {
      console.error("Failed to start egress:", err);
    });
  }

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

  // Step 1: Signal agents to save recordings to Cloudinary (room stays alive)
  console.log(`[Orchestrator] Signaling agents to save recordings...`);
  await signalAgentsToSave(sessionId);

  // Step 2: Wait for agents to finish uploading recordings
  console.log(`[Orchestrator] Waiting 20s for agents to upload recordings...`);
  await new Promise((resolve) => setTimeout(resolve, 20_000));

  // Step 3: Stop composite egress and save recording URL
  await stopCompositeEgressAndSaveUrl(sessionId);

  // Step 4: Process session and clean up
  if (triggerEvaluation) {
    const result = await processCompletedSession(sessionId);
    console.log(
      `[Orchestrator] Session processed - Score: ${result.overallScore}, Pass: ${result.passFail}`
    );
    await cleanupSession(sessionId);
    return { conversationId: result.conversationId };
  } else {
    const result = await processFailedSession(sessionId, "skipped_evaluation");
    await cleanupSession(sessionId);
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

  // Signal agents to save recordings first
  console.log(`[Orchestrator] Signaling agents to save recordings...`);
  await signalAgentsToSave(sessionId);
  console.log(`[Orchestrator] Waiting 20s for agents to upload recordings...`);
  await new Promise((resolve) => setTimeout(resolve, 20_000));

  // Stop composite egress (best-effort)
  await stopCompositeEgressAndSaveUrl(sessionId);

  const result = await processFailedSession(sessionId, error);
  await cleanupSession(sessionId);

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
