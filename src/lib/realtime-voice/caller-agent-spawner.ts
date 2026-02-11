import { spawn, ChildProcess } from "child_process";
import { exec } from "child_process";
import { promisify } from "util";
import path from "path";
import { dispatchAgentToRoom, type DispatchResult } from "../livekit/room-manager";

const execAsync = promisify(exec);

export type SpawnMode = "local" | "docker" | "lambda" | "worker";

export interface SpawnParams {
  sessionId: string;
  roomName: string;
  callerToken: string;
}

export interface SupportAgentSpawnParams {
  sessionId: string;
  roomName: string;
  agentToken: string;
}

export interface SpawnResult {
  processId: string;
  spawned: boolean;
  error: string | null;
  cleanup: () => Promise<void>;
}

// Track active processes for cleanup
const activeProcesses = new Map<string, ChildProcess | string>();

/**
 * Get the spawn mode from environment variable
 */
export function getSpawnMode(): SpawnMode {
  return (process.env.CALLER_AGENT_MODE as SpawnMode) || "local";
}

/**
 * Get the caller agent directory path
 */
function getCallerAgentPath(): string {
  return path.join(process.cwd(), "agents", "caller_agent", "main.py");
}

/**
 * Get the support agent directory path
 */
function getSupportAgentPath(): string {
  return path.join(process.cwd(), "agents", "support_agent", "main.py");
}

/**
 * Get the Python executable path for caller agent (uses venv if available)
 */
function getPythonPath(): string {
  // Use CALLER_AGENT_PYTHON env var if set, otherwise fallback to system python
  // For venv usage, set CALLER_AGENT_PYTHON to the venv python path
  return process.env.CALLER_AGENT_PYTHON || "python3";
}

/**
 * Get the Python executable path for support agent (uses venv if available)
 */
function getSupportAgentPythonPath(): string {
  // Use SUPPORT_AGENT_PYTHON env var if set, otherwise fallback to system python
  // For venv usage, set SUPPORT_AGENT_PYTHON to the venv python path
  return process.env.SUPPORT_AGENT_PYTHON || "python3";
}

/**
 * Spawn a caller agent process
 */
export async function spawnCallerAgent(
  params: SpawnParams
): Promise<SpawnResult> {
  const mode = getSpawnMode();

  switch (mode) {
    case "local":
      return spawnLocalAgent(params);
    case "docker":
      return spawnDockerAgent(params);
    case "worker":
      return dispatchWorkerAgent(params.roomName, "voila-caller", params.sessionId);
    case "lambda":
      throw new Error("Lambda spawn mode not yet implemented");
    default:
      throw new Error(`Unsupported spawn mode: ${mode}`);
  }
}

/**
 * Dispatch agent via LiveKit Agent Dispatch (worker mode)
 * Workers are long-running processes that register with LiveKit and receive dispatched jobs.
 */
async function dispatchWorkerAgent(
  roomName: string,
  agentName: string,
  sessionId: string
): Promise<SpawnResult> {
  console.log(`[WorkerDispatch] Dispatching ${agentName} to room ${roomName}`);

  const result: DispatchResult = await dispatchAgentToRoom(roomName, agentName, {
    sessionId,
    dispatchedAt: new Date().toISOString(),
  });

  if (result.dispatched) {
    // Track dispatch for worker mode (string ID, not a process)
    const dispatchId = `worker-${agentName}-${sessionId}`;
    activeProcesses.set(sessionId, dispatchId);

    return {
      processId: result.dispatchId || dispatchId,
      spawned: true,
      error: null,
      cleanup: async () => {
        // In worker mode, LiveKit handles agent lifecycle
        // No process to kill - just remove from tracking
        activeProcesses.delete(sessionId);
        console.log(`[WorkerDispatch] Cleaned up dispatch tracking for ${sessionId}`);
      },
    };
  } else {
    return {
      processId: "none",
      spawned: false,
      error: result.error || `Failed to dispatch ${agentName}`,
      cleanup: async () => {},
    };
  }
}

/**
 * Spawn a local Python process
 */
async function spawnLocalAgent(params: SpawnParams): Promise<SpawnResult> {
  const agentPath = getCallerAgentPath();
  const pythonPath = getPythonPath();

  console.log(`[CallerAgentSpawner] Spawning local agent for session ${params.sessionId}`);
  console.log(`[CallerAgentSpawner] Python path: ${pythonPath}`);
  console.log(`[CallerAgentSpawner] Agent path: ${agentPath}`);

  // Check if agent file exists
  const fs = await import("fs");
  if (!fs.existsSync(agentPath)) {
    const error = `Caller agent not found at ${agentPath}`;
    console.error(`[CallerAgentSpawner] ${error}`);
    return {
      processId: "none",
      spawned: false,
      error,
      cleanup: async () => {},
    };
  }

  // Build environment for the Python process
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    SESSION_ID: params.sessionId,
    VOILA_API_URL: process.env.VOILA_API_URL || "http://localhost:3000",
  };

  return new Promise((resolve) => {
    let spawnError: string | null = null;
    let stderrOutput = "";
    let resolved = false;

    const proc = spawn(
      pythonPath,
      ["-B", "-u", agentPath, "--session-id", params.sessionId],
      {
        env: { ...env, PYTHONDONTWRITEBYTECODE: "1" },
        stdio: ["ignore", "pipe", "pipe"],
        detached: false,
      }
    );

    const processId = `local-${proc.pid}`;

    // Log stdout
    proc.stdout?.on("data", (data: Buffer) => {
      const message = data.toString().trim();
      if (message) {
        console.log(`[Caller ${params.sessionId.slice(0, 8)}] ${message}`);
      }
    });

    // Capture stderr for error reporting
    proc.stderr?.on("data", (data: Buffer) => {
      const message = data.toString().trim();
      if (message) {
        console.error(`[Caller ${params.sessionId.slice(0, 8)}] ERROR: ${message}`);
        stderrOutput += message + "\n";
      }
    });

    // Handle spawn error (e.g., python not found)
    proc.on("error", (error) => {
      console.error(`[CallerAgentSpawner] Spawn error:`, error);
      spawnError = `Failed to spawn Python process: ${error.message}. Make sure Python is installed and the path is correct.`;
      activeProcesses.delete(params.sessionId);

      if (!resolved) {
        resolved = true;
        resolve({
          processId,
          spawned: false,
          error: spawnError,
          cleanup: async () => {},
        });
      }
    });

    // Handle early exit (import errors, etc.)
    proc.on("exit", (code, signal) => {
      console.log(
        `[CallerAgentSpawner] Agent ${params.sessionId.slice(0, 8)} exited with code ${code}, signal ${signal}`
      );
      activeProcesses.delete(params.sessionId);

      // If process exits immediately with error, it's likely a dependency issue
      if (!resolved && code !== 0) {
        resolved = true;
        let errorMsg = `Caller agent exited with code ${code}`;

        // Parse common Python errors
        if (stderrOutput.includes("ModuleNotFoundError")) {
          const match = stderrOutput.match(/ModuleNotFoundError: No module named '([^']+)'/);
          const moduleName = match ? match[1] : "unknown";
          errorMsg = `Missing Python module: ${moduleName}. Run: cd agents/caller_agent && pip install -r requirements.txt`;
        } else if (stderrOutput.includes("No such file or directory")) {
          errorMsg = `Python executable not found at: ${pythonPath}`;
        } else if (stderrOutput) {
          // Get last meaningful line of stderr
          const lines = stderrOutput.trim().split("\n");
          errorMsg = lines[lines.length - 1] || errorMsg;
        }

        resolve({
          processId,
          spawned: false,
          error: errorMsg,
          cleanup: async () => {},
        });
      }
    });

    // Track the process
    activeProcesses.set(params.sessionId, proc);

    // Give it a moment to fail on import errors, then resolve as success
    setTimeout(() => {
      if (!resolved) {
        resolved = true;
        resolve({
          processId,
          spawned: true,
          error: null,
          cleanup: async () => {
            try {
              if (!proc.killed) {
                proc.kill("SIGTERM");
                await new Promise((r) => setTimeout(r, 1000));
                if (!proc.killed) {
                  proc.kill("SIGKILL");
                }
              }
              activeProcesses.delete(params.sessionId);
            } catch (error) {
              console.error(`[CallerAgentSpawner] Cleanup error:`, error);
            }
          },
        });
      }
    }, 2000); // Wait 2 seconds for potential import errors
  });
}

/**
 * Spawn a Docker container
 */
async function spawnDockerAgent(params: SpawnParams): Promise<SpawnResult> {
  const image = process.env.CALLER_AGENT_IMAGE || "voila-caller-agent:latest";
  const containerName = `caller-${params.sessionId.slice(0, 8)}`;

  console.log(`[CallerAgentSpawner] Spawning Docker container for session ${params.sessionId}`);

  const envVars = [
    `-e LIVEKIT_URL=${process.env.LIVEKIT_URL}`,
    `-e LIVEKIT_API_KEY=${process.env.LIVEKIT_API_KEY}`,
    `-e LIVEKIT_API_SECRET=${process.env.LIVEKIT_API_SECRET}`,
    `-e DEEPGRAM_API_KEY=${process.env.DEEPGRAM_API_KEY}`,
    `-e GROQ_API_KEY=${process.env.GROQ_API_KEY}`,
    `-e FAL_AI_API_KEY=${process.env.FAL_AI_API_KEY}`,
    `-e VOILA_API_URL=${process.env.VOILA_API_URL || "http://host.docker.internal:3000"}`,
  ].join(" ");

  const command = `docker run -d --name ${containerName} ${envVars} ${image} --session-id ${params.sessionId}`;

  try {
    const { stdout } = await execAsync(command);
    const containerId = stdout.trim();
    console.log(`[CallerAgentSpawner] Container started: ${containerId.slice(0, 12)}`);

    // Track the container
    activeProcesses.set(params.sessionId, containerName);

    return {
      processId: containerName,
      spawned: true,
      error: null,
      cleanup: async () => {
        try {
          await execAsync(`docker stop ${containerName}`);
          await execAsync(`docker rm ${containerName}`);
          activeProcesses.delete(params.sessionId);
        } catch (error) {
          // Container might already be stopped/removed
          console.error(`[CallerAgentSpawner] Docker cleanup error:`, error);
        }
      },
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error(`[CallerAgentSpawner] Docker spawn error:`, errorMessage);
    return {
      processId: containerName,
      spawned: false,
      error: `Failed to spawn Docker container: ${errorMessage}`,
      cleanup: async () => {},
    };
  }
}

/**
 * Kill a caller agent by session ID
 */
export async function killCallerAgent(sessionId: string): Promise<void> {
  const process = activeProcesses.get(sessionId);
  if (!process) {
    console.log(`[CallerAgentSpawner] No active process for session ${sessionId}`);
    return;
  }

  if (typeof process === "string") {
    // Worker dispatch or Docker container
    if (process.startsWith("worker-")) {
      // Worker mode: LiveKit handles lifecycle, just clean up tracking
      console.log(`[CallerAgentSpawner] Worker mode - removing dispatch tracking for ${sessionId}`);
    } else {
      // Docker container
      try {
        await execAsync(`docker stop ${process}`);
        await execAsync(`docker rm ${process}`);
      } catch (error) {
        console.error(`[CallerAgentSpawner] Failed to kill Docker container:`, error);
      }
    }
  } else {
    // Local process
    try {
      process.kill("SIGTERM");
    } catch (error) {
      console.error(`[CallerAgentSpawner] Failed to kill local process:`, error);
    }
  }

  activeProcesses.delete(sessionId);
}

/**
 * Check if a caller agent is running
 */
export function isAgentRunning(sessionId: string): boolean {
  return activeProcesses.has(sessionId);
}

/**
 * Get count of active agents
 */
export function getActiveAgentCount(): number {
  return activeProcesses.size;
}

/**
 * Cleanup all active agents (for shutdown)
 */
export async function cleanupAllAgents(): Promise<void> {
  console.log(`[CallerAgentSpawner] Cleaning up ${activeProcesses.size} active agents`);

  const cleanupPromises = Array.from(activeProcesses.keys()).map((sessionId) =>
    killCallerAgent(sessionId)
  );

  await Promise.allSettled(cleanupPromises);
}

/**
 * Spawn a local support agent (customer support side)
 */
export async function spawnSupportAgent(
  params: SupportAgentSpawnParams
): Promise<SpawnResult> {
  const mode = getSpawnMode();

  // Worker mode: dispatch via LiveKit instead of spawning a process
  if (mode === "worker") {
    return dispatchWorkerAgent(params.roomName, "voila-support", params.sessionId);
  }

  // Local mode: spawn a Python process
  const agentPath = getSupportAgentPath();
  const pythonPath = getSupportAgentPythonPath();
  const supportSessionId = `support-${params.sessionId}`;

  console.log(`[ResponderAgentSpawner] Spawning local support agent for session ${params.sessionId}`);
  console.log(`[ResponderAgentSpawner] Python path: ${pythonPath}`);
  console.log(`[ResponderAgentSpawner] Agent path: ${agentPath}`);

  // Check if agent file exists
  const fs = await import("fs");
  if (!fs.existsSync(agentPath)) {
    const error = `Support agent not found at ${agentPath}`;
    console.error(`[ResponderAgentSpawner] ${error}`);
    return {
      processId: "none",
      spawned: false,
      error,
      cleanup: async () => {},
    };
  }

  // Build environment for the Python process
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    SESSION_ID: params.sessionId,
    VOILA_API_URL: process.env.VOILA_API_URL || "http://localhost:3000",
  };

  return new Promise((resolve) => {
    let spawnError: string | null = null;
    let stderrOutput = "";
    let resolved = false;

    const proc = spawn(
      pythonPath,
      ["-B", "-u", agentPath, "--session-id", params.sessionId],
      {
        env: { ...env, PYTHONDONTWRITEBYTECODE: "1" },
        stdio: ["ignore", "pipe", "pipe"],
        detached: false,
      }
    );

    const processId = `support-local-${proc.pid}`;

    // Log stdout
    proc.stdout?.on("data", (data: Buffer) => {
      const message = data.toString().trim();
      if (message) {
        console.log(`[Responder ${params.sessionId.slice(0, 8)}] ${message}`);
      }
    });

    // Capture stderr for error reporting
    proc.stderr?.on("data", (data: Buffer) => {
      const message = data.toString().trim();
      if (message) {
        console.error(`[Responder ${params.sessionId.slice(0, 8)}] ERROR: ${message}`);
        stderrOutput += message + "\n";
      }
    });

    // Handle spawn error
    proc.on("error", (error) => {
      console.error(`[ResponderAgentSpawner] Spawn error:`, error);
      spawnError = `Failed to spawn Python process: ${error.message}`;
      activeProcesses.delete(supportSessionId);

      if (!resolved) {
        resolved = true;
        resolve({
          processId,
          spawned: false,
          error: spawnError,
          cleanup: async () => {},
        });
      }
    });

    // Handle early exit
    proc.on("exit", (code, signal) => {
      console.log(
        `[ResponderAgentSpawner] Agent ${params.sessionId.slice(0, 8)} exited with code ${code}, signal ${signal}`
      );
      activeProcesses.delete(supportSessionId);

      if (!resolved && code !== 0) {
        resolved = true;
        let errorMsg = `Support agent exited with code ${code}`;

        if (stderrOutput.includes("ModuleNotFoundError")) {
          const match = stderrOutput.match(/ModuleNotFoundError: No module named '([^']+)'/);
          const moduleName = match ? match[1] : "unknown";
          errorMsg = `Missing Python module: ${moduleName}. Run: cd agents/support_agent && pip install -r requirements.txt`;
        } else if (stderrOutput) {
          const lines = stderrOutput.trim().split("\n");
          errorMsg = lines[lines.length - 1] || errorMsg;
        }

        resolve({
          processId,
          spawned: false,
          error: errorMsg,
          cleanup: async () => {},
        });
      }
    });

    // Track the process
    activeProcesses.set(supportSessionId, proc);

    // Give it a moment to fail on import errors
    setTimeout(() => {
      if (!resolved) {
        resolved = true;
        resolve({
          processId,
          spawned: true,
          error: null,
          cleanup: async () => {
            try {
              if (!proc.killed) {
                proc.kill("SIGTERM");
                await new Promise((r) => setTimeout(r, 1000));
                if (!proc.killed) {
                  proc.kill("SIGKILL");
                }
              }
              activeProcesses.delete(supportSessionId);
            } catch (error) {
              console.error(`[ResponderAgentSpawner] Cleanup error:`, error);
            }
          },
        });
      }
    }, 2000);
  });
}

/**
 * Kill a support agent by session ID
 */
export async function killSupportAgent(sessionId: string): Promise<void> {
  const mode = getSpawnMode();

  // Worker mode: LiveKit handles agent lifecycle
  if (mode === "worker") {
    const dispatchId = activeProcesses.get(sessionId);
    if (dispatchId && typeof dispatchId === "string" && dispatchId.startsWith("worker-")) {
      console.log(`[ResponderAgentSpawner] Worker mode - removing dispatch tracking for ${sessionId}`);
      activeProcesses.delete(sessionId);
    }
    return;
  }

  // Local mode
  const supportSessionId = `support-${sessionId}`;
  const process = activeProcesses.get(supportSessionId);
  if (!process) {
    console.log(`[ResponderAgentSpawner] No active process for session ${sessionId}`);
    return;
  }

  if (typeof process !== "string") {
    try {
      process.kill("SIGTERM");
    } catch (error) {
      console.error(`[ResponderAgentSpawner] Failed to kill local process:`, error);
    }
  }

  activeProcesses.delete(supportSessionId);
}
