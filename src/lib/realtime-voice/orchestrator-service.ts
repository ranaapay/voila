/**
 * Agent Orchestrator Service
 *
 * Centralized lifecycle management for LiveKit voice conversations.
 * Handles agent dispatch, spawning, health monitoring, and failure recovery.
 */

import { getParticipants } from "@/lib/livekit/room-manager";
import { PARTICIPANT_PREFIX } from "@/lib/livekit/types";
import {
  spawnCallerAgent,
  killCallerAgent,
  type SpawnResult,
} from "./caller-agent-spawner";
import { getSession, updateSessionStatus } from "./session-manager";
import { createModuleLogger } from "@/lib/logging/logger";

const logger = createModuleLogger("Orchestrator");

/**
 * Configuration for orchestrating a session
 */
export interface OrchestrationConfig {
  sessionId: string;
  roomName: string;
  agentName: string;
  callerToken: string;
}

/**
 * Result of orchestration attempt
 */
export interface OrchestrationResult {
  success: boolean;
  userAgentConnected: boolean;
  callerAgentConnected: boolean;
  callerProcessId?: string;
  error?: string;
}

/**
 * Agent health status
 */
export interface AgentHealth {
  connected: boolean;
  identity?: string;
  state?: string;
}

/**
 * Health check result for both agents
 */
export interface HealthCheckResult {
  userAgent: AgentHealth;
  callerAgent: AgentHealth;
  bothReady: boolean;
  timestamp: Date;
}

/**
 * Wait for a condition to be true with timeout
 */
async function waitFor(
  condition: () => Promise<boolean>,
  options: {
    timeout: number;
    interval: number;
    description: string;
  }
): Promise<boolean> {
  const { timeout, interval, description } = options;
  const startTime = Date.now();

  while (Date.now() - startTime < timeout) {
    if (await condition()) {
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, interval));
  }

  logger.error({ description, timeout }, 'Timeout waiting for condition');
  return false;
}

/**
 * Check if user's agent (dispatched agent) is connected to the room
 */
export async function ensureUserAgentReady(
  roomName: string,
  timeout = 30000
): Promise<boolean> {
  logger.info({ roomName }, "Waiting for user's agent to join room");

  const isReady = await waitFor(
    async () => {
      try {
        const participants = await getParticipants(roomName);
        const userAgent = participants.find((p) =>
          p.identity.startsWith(PARTICIPANT_PREFIX.AGENT)
        );

        if (userAgent) {
          logger.info({
            roomName,
            identity: userAgent.identity,
            state: userAgent.state,
          }, "User's agent connected");
          return true;
        }
        return false;
      } catch (error) {
        // Room might not exist yet
        return false;
      }
    },
    {
      timeout,
      interval: 1000,
      description: "user's agent to join room",
    }
  );

  if (!isReady) {
    logger.error({ roomName, timeout }, "User's agent did not join within timeout");
  }

  return isReady;
}

/**
 * Spawn caller agent and wait for it to connect to the room
 */
export async function spawnAndMonitorCaller(
  config: OrchestrationConfig,
  timeout = 30000
): Promise<{ success: boolean; processId?: string; error?: string }> {
  logger.info({ sessionId: config.sessionId }, 'Spawning caller agent');

  // Spawn the caller agent process
  const spawnResult = await spawnCallerAgent({
    sessionId: config.sessionId,
    roomName: config.roomName,
    callerToken: config.callerToken,
  });

  if (!spawnResult.spawned) {
    return {
      success: false,
      error: spawnResult.error || "Failed to spawn caller agent",
    };
  }

  logger.info({ sessionId: config.sessionId, processId: spawnResult.processId }, 'Caller agent spawned');

  // Wait for caller to connect to the room
  const isConnected = await waitFor(
    async () => {
      try {
        const participants = await getParticipants(config.roomName);
        const callerAgent = participants.find((p) =>
          p.identity.startsWith(PARTICIPANT_PREFIX.CALLER)
        );

        if (callerAgent) {
          logger.info({
            sessionId: config.sessionId,
            identity: callerAgent.identity,
            state: callerAgent.state,
          }, 'Caller agent connected');
          return true;
        }
        return false;
      } catch (error) {
        return false;
      }
    },
    {
      timeout,
      interval: 1000,
      description: "caller agent to join room",
    }
  );

  if (!isConnected) {
    logger.error({ sessionId: config.sessionId, timeout }, 'Caller agent did not connect within timeout');
    // Kill the spawned process since it's not connecting
    try {
      await killCallerAgent(config.sessionId);
    } catch (error) {
      logger.warn({ sessionId: config.sessionId, error }, 'Failed to kill non-connecting caller agent');
    }

    return {
      success: false,
      processId: spawnResult.processId,
      error: "Caller agent spawned but did not connect to room",
    };
  }

  return {
    success: true,
    processId: spawnResult.processId,
  };
}

/**
 * Monitor both agents' health by checking room participants
 */
export async function monitorBothAgents(
  roomName: string
): Promise<HealthCheckResult> {
  try {
    const participants = await getParticipants(roomName);

    const userAgent = participants.find((p) =>
      p.identity.startsWith(PARTICIPANT_PREFIX.AGENT)
    );
    const callerAgent = participants.find((p) =>
      p.identity.startsWith(PARTICIPANT_PREFIX.CALLER)
    );

    return {
      userAgent: {
        connected: !!userAgent,
        identity: userAgent?.identity,
        state: userAgent?.state !== undefined ? String(userAgent.state) : undefined,
      },
      callerAgent: {
        connected: !!callerAgent,
        identity: callerAgent?.identity,
        state: callerAgent?.state !== undefined ? String(callerAgent.state) : undefined,
      },
      bothReady: !!userAgent && !!callerAgent,
      timestamp: new Date(),
    };
  } catch (error) {
    logger.error({ roomName, error }, 'Failed to monitor agents');
    return {
      userAgent: { connected: false },
      callerAgent: { connected: false },
      bothReady: false,
      timestamp: new Date(),
    };
  }
}

/**
 * Handle agent failure by attempting restart (if appropriate)
 */
export async function restartOnFailure(
  sessionId: string,
  config: OrchestrationConfig,
  failedAgent: "user" | "caller"
): Promise<boolean> {
  logger.info({ sessionId, failedAgent }, 'Handling agent failure');

  const session = await getSession(sessionId);
  if (!session || session.status === "ended" || session.status === "failed") {
    logger.info({ sessionId }, 'Session already ended/failed, not restarting');
    return false;
  }

  if (failedAgent === "caller") {
    // Restart caller agent
    logger.info({ sessionId }, 'Attempting to restart caller agent');

    // Kill existing process if any
    try {
      await killCallerAgent(sessionId);
    } catch (error) {
      logger.warn({ sessionId, error }, 'Error killing old caller agent');
    }

    // Spawn new caller
    const result = await spawnAndMonitorCaller(config, 20000);

    if (result.success) {
      logger.info({ sessionId }, 'Caller agent successfully restarted');
      return true;
    } else {
      logger.error({ sessionId, error: result.error }, 'Failed to restart caller agent');
      await updateSessionStatus(sessionId, "failed", result.error);
      return false;
    }
  } else {
    // User's agent failed - we can't restart it (user manages it)
    logger.error({ sessionId }, "User's agent failed - cannot restart (user-managed)");
    await updateSessionStatus(
      sessionId,
      "failed",
      "User's LiveKit agent disconnected unexpectedly"
    );
    return false;
  }
}

/**
 * Main orchestration flow: ensure both agents are ready before starting conversation
 */
export async function orchestrateSession(
  config: OrchestrationConfig
): Promise<OrchestrationResult> {
  logger.info({ sessionId: config.sessionId }, 'Orchestrating session');

  // Step 1: Ensure user's agent is connected
  // (User's agent should already be dispatched by this point)
  const userAgentReady = await ensureUserAgentReady(config.roomName, 30000);

  if (!userAgentReady) {
    return {
      success: false,
      userAgentConnected: false,
      callerAgentConnected: false,
      error: "User's agent did not join room within timeout",
    };
  }

  // Step 2: Spawn and wait for caller agent
  const callerResult = await spawnAndMonitorCaller(config, 30000);

  if (!callerResult.success) {
    return {
      success: false,
      userAgentConnected: true,
      callerAgentConnected: false,
      error: callerResult.error,
    };
  }

  // Step 3: Final verification - both agents ready
  const health = await monitorBothAgents(config.roomName);

  if (!health.bothReady) {
    return {
      success: false,
      userAgentConnected: health.userAgent.connected,
      callerAgentConnected: health.callerAgent.connected,
      error: "One or both agents not ready after orchestration",
    };
  }

  logger.info({ sessionId: config.sessionId }, 'Session successfully orchestrated - both agents ready!');

  return {
    success: true,
    userAgentConnected: true,
    callerAgentConnected: true,
    callerProcessId: callerResult.processId,
  };
}

/**
 * Start continuous health monitoring for a session
 * Returns a cleanup function to stop monitoring
 */
export function startHealthMonitoring(
  sessionId: string,
  roomName: string,
  config: OrchestrationConfig,
  intervalMs = 5000
): () => void {
  logger.info({ sessionId }, 'Starting health monitoring');

  let monitoring = true;
  let consecutiveFailures = 0;
  const maxFailures = 3;

  const monitor = async () => {
    while (monitoring) {
      const session = await getSession(sessionId);

      // Stop monitoring if session ended
      if (!session || session.status === "ended" || session.status === "failed") {
        logger.info({ sessionId }, 'Session ended, stopping health monitoring');
        break;
      }

      // Check health
      const health = await monitorBothAgents(roomName);

      if (!health.bothReady) {
        consecutiveFailures++;
        logger.warn({
          sessionId,
          consecutiveFailures,
          maxFailures,
          userAgentConnected: health.userAgent.connected,
          callerAgentConnected: health.callerAgent.connected,
        }, 'Health check failed');

        if (consecutiveFailures >= maxFailures) {
          logger.error({ sessionId }, 'Max failures reached, attempting recovery');

          // Determine which agent failed
          if (!health.callerAgent.connected) {
            const restarted = await restartOnFailure(sessionId, config, "caller");
            if (restarted) {
              consecutiveFailures = 0;
            } else {
              break; // Give up
            }
          } else if (!health.userAgent.connected) {
            await restartOnFailure(sessionId, config, "user");
            break; // Can't restart user's agent
          }
        }
      } else {
        // Reset failure counter on success
        if (consecutiveFailures > 0) {
          logger.info({ sessionId }, 'Health check recovered');
          consecutiveFailures = 0;
        }
      }

      await new Promise((resolve) => setTimeout(resolve, intervalMs));
    }

    logger.info({ sessionId }, 'Health monitoring stopped');
  };

  // Start monitoring in background
  monitor().catch((error) => {
    logger.error({ sessionId, error }, 'Health monitoring error');
  });

  // Return cleanup function
  return () => {
    monitoring = false;
  };
}
