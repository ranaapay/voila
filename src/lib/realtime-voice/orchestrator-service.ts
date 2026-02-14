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

  console.error(`[Orchestrator] Timeout waiting for: ${description}`);
  return false;
}

/**
 * Check if user's agent (dispatched agent) is connected to the room
 */
export async function ensureUserAgentReady(
  roomName: string,
  timeout = 30000
): Promise<boolean> {
  console.log(`[Orchestrator] Waiting for user's agent to join room: ${roomName}`);

  const isReady = await waitFor(
    async () => {
      try {
        const participants = await getParticipants(roomName);
        const userAgent = participants.find((p) =>
          p.identity.startsWith(PARTICIPANT_PREFIX.AGENT)
        );

        if (userAgent) {
          console.log(
            `[Orchestrator] User's agent connected: ${userAgent.identity} (state: ${userAgent.state})`
          );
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
    console.error(`[Orchestrator] User's agent did not join within ${timeout}ms`);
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
  console.log(`[Orchestrator] Spawning caller agent for session ${config.sessionId}`);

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

  console.log(`[Orchestrator] Caller agent spawned: ${spawnResult.processId}`);

  // Wait for caller to connect to the room
  const isConnected = await waitFor(
    async () => {
      try {
        const participants = await getParticipants(config.roomName);
        const callerAgent = participants.find((p) =>
          p.identity.startsWith(PARTICIPANT_PREFIX.CALLER)
        );

        if (callerAgent) {
          console.log(
            `[Orchestrator] Caller agent connected: ${callerAgent.identity} (state: ${callerAgent.state})`
          );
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
    console.error(`[Orchestrator] Caller agent did not connect within ${timeout}ms`);
    // Kill the spawned process since it's not connecting
    try {
      await killCallerAgent(config.sessionId);
    } catch (error) {
      console.warn(`[Orchestrator] Failed to kill non-connecting caller agent:`, error);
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
    console.error(`[Orchestrator] Failed to monitor agents:`, error);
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
  console.log(`[Orchestrator] Handling ${failedAgent} agent failure for session ${sessionId}`);

  const session = await getSession(sessionId);
  if (!session || session.status === "ended" || session.status === "failed") {
    console.log(`[Orchestrator] Session already ended/failed, not restarting`);
    return false;
  }

  if (failedAgent === "caller") {
    // Restart caller agent
    console.log(`[Orchestrator] Attempting to restart caller agent`);

    // Kill existing process if any
    try {
      await killCallerAgent(sessionId);
    } catch (error) {
      console.warn(`[Orchestrator] Error killing old caller agent:`, error);
    }

    // Spawn new caller
    const result = await spawnAndMonitorCaller(config, 20000);

    if (result.success) {
      console.log(`[Orchestrator] Caller agent successfully restarted`);
      return true;
    } else {
      console.error(`[Orchestrator] Failed to restart caller agent: ${result.error}`);
      await updateSessionStatus(sessionId, "failed", result.error);
      return false;
    }
  } else {
    // User's agent failed - we can't restart it (user manages it)
    console.error(`[Orchestrator] User's agent failed - cannot restart (user-managed)`);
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
  console.log(`[Orchestrator] Orchestrating session: ${config.sessionId}`);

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

  console.log(`[Orchestrator] Session successfully orchestrated - both agents ready!`);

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
  console.log(`[Orchestrator] Starting health monitoring for session ${sessionId}`);

  let monitoring = true;
  let consecutiveFailures = 0;
  const maxFailures = 3;

  const monitor = async () => {
    while (monitoring) {
      const session = await getSession(sessionId);

      // Stop monitoring if session ended
      if (!session || session.status === "ended" || session.status === "failed") {
        console.log(`[Orchestrator] Session ended, stopping health monitoring`);
        break;
      }

      // Check health
      const health = await monitorBothAgents(roomName);

      if (!health.bothReady) {
        consecutiveFailures++;
        console.warn(
          `[Orchestrator] Health check failed (${consecutiveFailures}/${maxFailures}):`,
          {
            userAgent: health.userAgent.connected,
            callerAgent: health.callerAgent.connected,
          }
        );

        if (consecutiveFailures >= maxFailures) {
          console.error(`[Orchestrator] Max failures reached, attempting recovery`);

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
          console.log(`[Orchestrator] Health check recovered`);
          consecutiveFailures = 0;
        }
      }

      await new Promise((resolve) => setTimeout(resolve, intervalMs));
    }

    console.log(`[Orchestrator] Health monitoring stopped for session ${sessionId}`);
  };

  // Start monitoring in background
  monitor().catch((error) => {
    console.error(`[Orchestrator] Health monitoring error:`, error);
  });

  // Return cleanup function
  return () => {
    monitoring = false;
  };
}
