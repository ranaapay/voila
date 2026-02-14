import { db } from "@/db";
import { livekitSessions } from "@/db/schema/livekit-sessions";
import { testRuns } from "@/db/schema";
import type { LiveTranscriptTurn } from "@/db/schema/livekit-sessions";
import { eq, inArray } from "drizzle-orm";
import { createModuleLogger } from "@/lib/logging/logger";
import {
  createRoom,
  deleteRoom,
  generateAgentCredentials,
  generateCallerToken,
  generateRoomName,
  dispatchAgentToRoom,
  type DispatchResult,
} from "@/lib/livekit/room-manager";
import { stopEgress } from "@/lib/livekit/egress-client";
import type { LiveKitSessionStatus } from "@/lib/livekit/types";
import { spawnCallerAgent, killCallerAgent, spawnSupportAgent, killSupportAgent, getSpawnMode } from "./caller-agent-spawner";

const logger = createModuleLogger('SessionManager');

export interface CreateSessionParams {
  testRunId: string;
  scenarioId: string;
  agentId: string;
}

export interface CreateSessionResult {
  sessionId: string;
  roomName: string;
  agentConnectionUrl: string;
  agentToken: string;
  dispatch: DispatchResult;
}

export interface SessionStatus {
  sessionId: string;
  status: LiveKitSessionStatus;
  turnCount: number;
  durationMs: number | null;
  liveTranscript: LiveTranscriptTurn[];
  conversationId: string | null;
  errorMessage: string | null;
  recordingUrl: string | null;
}

/**
 * Create a new LiveKit voice session
 *
 * This spawns BOTH agents locally (no LiveKit Cloud dispatch):
 * 1. Support Agent - acts as customer support (uses agent's system prompt)
 * 2. Caller Agent - simulates a caller (uses scenario persona)
 */
export async function createSession(
  params: CreateSessionParams
): Promise<CreateSessionResult> {
  const sessionId = crypto.randomUUID();
  const roomName = generateRoomName(sessionId);

  logger.info({ sessionId, scenarioId: params.scenarioId, roomName }, 'Creating session');

  // Create the LiveKit room
  let roomSid: string;
  try {
    const roomResult = await createRoom(roomName);
    roomSid = roomResult.roomSid;
    logger.info({ sessionId, roomName, roomSid }, 'Room created');
  } catch (error) {
    logger.error({ sessionId, roomName, error }, 'Failed to create room');
    throw error;
  }

  // Generate agent connection credentials (for responder agent)
  const { token: agentToken, url } = await generateAgentCredentials(roomName, params.agentId);

  // Generate caller token for the caller agent
  const callerToken = await generateCallerToken(roomName, sessionId);

  // Insert session record (no dispatch - both agents run locally)
  const [session] = await db
    .insert(livekitSessions)
    .values({
      id: sessionId,
      testRunId: params.testRunId,
      scenarioId: params.scenarioId,
      agentId: params.agentId,
      roomName,
      roomSid,
      status: "pending",
      agentConnectionUrl: url,
      agentToken: agentToken,
      dispatchedAgentName: "local-support-agent",
      dispatchId: null,
      dispatchError: null,
      liveTranscript: [],
      turnCount: 0,
    })
    .returning();

  // Spawn RESPONDER agent first (call center representative / agent under test)
  logger.info({ sessionId }, 'Spawning responder agent');
  const responderSpawnResult = await spawnSupportAgent({
    sessionId,
    roomName,
    agentToken,
  });

  if (!responderSpawnResult.spawned) {
    logger.error({ sessionId, error: responderSpawnResult.error }, 'Failed to spawn responder agent');
    await db
      .update(livekitSessions)
      .set({
        status: "failed",
        errorMessage: `Responder agent failed to spawn: ${responderSpawnResult.error}`,
      })
      .where(eq(livekitSessions.id, sessionId));

    return {
      sessionId: session.id,
      roomName,
      agentConnectionUrl: url,
      agentToken: agentToken,
      dispatch: {
        dispatched: false,
        agentName: null,
        dispatchId: null,
        error: responderSpawnResult.error,
      },
    };
  }

  logger.info({ sessionId, processId: responderSpawnResult.processId }, 'Responder agent spawned');

  // Small delay to let responder agent connect first
  // Worker mode: agents are already running, dispatch is instant - shorter delay
  const spawnMode = getSpawnMode();
  const delayMs = spawnMode === "worker" ? 200 : 1000;
  await new Promise((resolve) => setTimeout(resolve, delayMs));

  // Spawn CALLER agent (Voila test caller - scenario-based)
  logger.info({ sessionId }, 'Spawning caller agent');
  const callerSpawnResult = await spawnCallerAgent({
    sessionId,
    roomName,
    callerToken,
  });

  if (!callerSpawnResult.spawned) {
    logger.error({ sessionId, error: callerSpawnResult.error }, 'Failed to spawn caller');

    // Kill the responder agent since caller failed
    await killSupportAgent(sessionId);

    await db
      .update(livekitSessions)
      .set({
        callerAgentSpawned: false,
        callerAgentError: callerSpawnResult.error,
        status: "failed",
        errorMessage: `Caller agent failed to spawn: ${callerSpawnResult.error}`,
      })
      .where(eq(livekitSessions.id, sessionId));
  } else {
    logger.info({ sessionId, processId: callerSpawnResult.processId }, 'Caller agent spawned');

    // Update session - both agents spawned successfully
    await db
      .update(livekitSessions)
      .set({
        callerAgentProcessId: callerSpawnResult.processId,
        callerAgentSpawned: true,
        status: "connecting",
      })
      .where(eq(livekitSessions.id, sessionId));
  }

  return {
    sessionId: session.id,
    roomName,
    agentConnectionUrl: url,
    agentToken: agentToken,
    dispatch: {
      dispatched: true,
      agentName: "local-agents",
      dispatchId: `local-${sessionId}`,
      error: null,
    },
  };
}

/**
 * Get a session by ID
 */
export async function getSession(sessionId: string) {
  return db.query.livekitSessions.findFirst({
    where: eq(livekitSessions.id, sessionId),
  });
}

/**
 * Get session status for polling
 */
export async function getSessionStatus(
  sessionId: string
): Promise<SessionStatus | null> {
  const session = await getSession(sessionId);
  if (!session) return null;

  return {
    sessionId: session.id,
    status: session.status as LiveKitSessionStatus,
    turnCount: session.turnCount,
    durationMs: session.durationMs,
    liveTranscript: (session.liveTranscript as LiveTranscriptTurn[]) || [],
    conversationId: session.conversationId,
    errorMessage: session.errorMessage,
    recordingUrl: session.recordingUrl ?? null,
  };
}

/**
 * Update session status with appropriate timestamps
 */
export async function updateSessionStatus(
  sessionId: string,
  status: LiveKitSessionStatus,
  error?: string
): Promise<void> {
  const updates: Record<string, unknown> = { status };

  if (status === "active") {
    updates.startedAt = new Date();
  }

  if (status === "ended" || status === "failed") {
    const session = await getSession(sessionId);
    updates.endedAt = new Date();

    // Calculate duration if we have a start time
    if (session?.startedAt) {
      updates.durationMs =
        new Date().getTime() - new Date(session.startedAt).getTime();
    }
  }

  if (error) {
    updates.errorMessage = error;
  }

  await db
    .update(livekitSessions)
    .set(updates)
    .where(eq(livekitSessions.id, sessionId));
}

/**
 * Set the caller agent process ID
 */
export async function setCallerAgentProcessId(
  sessionId: string,
  processId: string
): Promise<void> {
  await db
    .update(livekitSessions)
    .set({ callerAgentProcessId: processId })
    .where(eq(livekitSessions.id, sessionId));
}

/**
 * Append a turn to the live transcript
 */
export async function appendTranscriptTurn(
  sessionId: string,
  turn: { role: "caller" | "agent"; content: string }
): Promise<void> {
  const session = await getSession(sessionId);
  if (!session) {
    throw new Error(`Session not found: ${sessionId}`);
  }

  const existingTranscript =
    (session.liveTranscript as LiveTranscriptTurn[]) || [];
  const newTurn: LiveTranscriptTurn = {
    ...turn,
    timestamp: new Date().toISOString(),
  };

  const transcript = [...existingTranscript, newTurn];

  await db
    .update(livekitSessions)
    .set({
      liveTranscript: transcript,
      turnCount: transcript.length,
    })
    .where(eq(livekitSessions.id, sessionId));
}

/**
 * Link a conversation to the session (after evaluation)
 */
export async function linkConversation(
  sessionId: string,
  conversationId: string
): Promise<void> {
  await db
    .update(livekitSessions)
    .set({ conversationId })
    .where(eq(livekitSessions.id, sessionId));
}

/**
 * Cleanup a session (stop egresses and delete LiveKit room)
 */
export async function cleanupSession(sessionId: string): Promise<void> {
  const session = await getSession(sessionId);
  if (!session?.roomName) return;

  // Kill caller agent process first
  if (session.callerAgentProcessId) {
    logger.info({ sessionId, processId: session.callerAgentProcessId }, 'Killing caller agent');
    try {
      await killCallerAgent(sessionId);
    } catch (error) {
      logger.warn({ sessionId, processId: session.callerAgentProcessId, error }, 'Failed to kill caller agent');
    }
  }

  // Stop any active egresses
  const egressIds = (session.egressIds as string[]) || [];
  for (const egressId of egressIds) {
    try {
      await stopEgress(egressId);
      logger.info({ sessionId, egressId }, 'Stopped egress');
    } catch (error) {
      // Egress may have already stopped
      logger.warn({ sessionId, egressId, error }, 'Failed to stop egress');
    }
  }

  // Clear egress IDs
  if (egressIds.length > 0) {
    await db
      .update(livekitSessions)
      .set({ egressIds: [] })
      .where(eq(livekitSessions.id, sessionId));
  }

  try {
    await deleteRoom(session.roomName);
  } catch (error) {
    logger.error({ sessionId, roomName: session.roomName, error }, 'Failed to delete room');
  }
}

/**
 * Get all active sessions (for monitoring/cleanup)
 */
export async function getActiveSessions() {
  return db.query.livekitSessions.findMany({
    where: inArray(livekitSessions.status, ["pending", "connecting", "active"]),
  });
}

/**
 * Get sessions for a test run
 */
export async function getSessionsForTestRun(testRunId: string) {
  return db.query.livekitSessions.findMany({
    where: eq(livekitSessions.testRunId, testRunId),
  });
}

/**
 * Generate caller token for the Python agent
 */
export async function getCallerToken(sessionId: string): Promise<string> {
  const session = await getSession(sessionId);
  if (!session) {
    throw new Error(`Session not found: ${sessionId}`);
  }

  return generateCallerToken(session.roomName, sessionId);
}
