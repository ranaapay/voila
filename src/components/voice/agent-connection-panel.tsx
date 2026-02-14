"use client";

import { useState, useEffect } from "react";
import { CheckCircle2, XCircle, AlertCircle, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface AgentConnectionPanelProps {
  sessionId: string;
  roomName: string;
  status: "pending" | "connecting" | "active" | "ended" | "failed";
  dispatchedAgentName: string | null;
  dispatchId: string | null;
  dispatchError: string | null;
  callerAgentSpawned: boolean | null;
  callerAgentError: string | null;
}

interface HealthStatus {
  userAgentConnected: boolean;
  callerAgentConnected: boolean;
  bothReady: boolean;
  participants: {
    userAgent: {
      identity: string;
      state: string;
    } | null;
    callerAgent: {
      identity: string;
      state: string;
    } | null;
  };
}

export function AgentConnectionPanel({
  sessionId,
  roomName,
  status,
  dispatchedAgentName,
  dispatchId,
  dispatchError,
  callerAgentSpawned,
  callerAgentError,
}: AgentConnectionPanelProps) {
  const [healthStatus, setHealthStatus] = useState<HealthStatus | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);

  // Poll health status every 2 seconds while session is active
  useEffect(() => {
    if (status === "ended" || status === "failed") {
      return;
    }

    const fetchHealth = async () => {
      try {
        setHealthLoading(true);
        const response = await fetch(`/api/realtime/sessions/${sessionId}/health`);
        if (response.ok) {
          const data = await response.json();
          setHealthStatus(data);
        }
      } catch (error) {
        console.error("Failed to fetch health status:", error);
      } finally {
        setHealthLoading(false);
      }
    };

    // Fetch immediately
    fetchHealth();

    // Then poll every 2 seconds
    const interval = setInterval(fetchHealth, 2000);

    return () => clearInterval(interval);
  }, [sessionId, status]);

  const statusVariant = {
    pending: "secondary",
    connecting: "secondary",
    active: "default",
    ended: "outline",
    failed: "destructive",
  } as const;

  const statusLabel = {
    pending: "Waiting",
    connecting: "Connecting",
    active: "Active",
    ended: "Ended",
    failed: "Failed",
  };

  // Determine help text based on current state
  const getHelpText = () => {
    if (healthStatus?.bothReady) {
      return "Both agents are in the room and conversing. Monitor the transcript below.";
    }
    if (dispatchError) {
      return `Failed to dispatch to your agent. ${dispatchError}`;
    }
    if (callerAgentError) {
      return `Caller agent failed to start. ${callerAgentError}`;
    }
    if (dispatchId && callerAgentSpawned && !healthStatus?.bothReady) {
      return "Agents dispatched and spawned. Waiting for them to join the room...";
    }
    if (dispatchId && !callerAgentSpawned) {
      return "Your agent was dispatched. Waiting for caller agent to spawn...";
    }
    return "Waiting for agents to join the room. Make sure your LiveKit agent is running.";
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">Agent Status</CardTitle>
          <Badge variant={statusVariant[status]}>{statusLabel[status]}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <label className="text-sm font-medium text-muted-foreground">
            Room Name
          </label>
          <p className="font-mono text-sm">{roomName}</p>
        </div>

        {/* LiveKit Agent (User's Agent) Status */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-muted-foreground">
            Your LiveKit Agent
          </label>
          {dispatchId ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2 rounded-md border border-green-500/50 bg-green-500/10 p-3">
                <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400 shrink-0" />
                <div className="text-sm text-green-600 dark:text-green-400">
                  <span className="font-medium">{dispatchedAgentName}</span> dispatched
                  <span className="ml-2 text-xs opacity-70">(ID: {dispatchId.slice(0, 8)}...)</span>
                </div>
              </div>
              {/* Health check status */}
              {healthStatus ? (
                healthStatus.userAgentConnected ? (
                  <div className="flex items-center gap-2 rounded-md border border-green-500/50 bg-green-500/10 p-3">
                    <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400 shrink-0" />
                    <div className="text-sm text-green-600 dark:text-green-400">
                      Connected to room
                      {healthStatus.participants.userAgent && (
                        <span className="ml-2 text-xs opacity-70 font-mono">
                          ({healthStatus.participants.userAgent.state})
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-md border border-amber-500/50 bg-amber-500/10 p-3">
                    <Loader2 className="h-4 w-4 text-amber-600 dark:text-amber-400 animate-spin shrink-0" />
                    <span className="text-sm text-amber-600 dark:text-amber-400">
                      Waiting for agent to join room...
                    </span>
                  </div>
                )
              ) : healthLoading ? (
                <div className="flex items-center gap-2 rounded-md border border-muted p-3">
                  <Loader2 className="h-4 w-4 text-muted-foreground animate-spin shrink-0" />
                  <span className="text-sm text-muted-foreground">Checking status...</span>
                </div>
              ) : null}
            </div>
          ) : dispatchError ? (
            <div className="flex items-start gap-2 rounded-md border border-amber-500/50 bg-amber-500/10 p-3">
              <AlertCircle className="h-4 w-4 mt-0.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <div className="text-sm text-amber-600 dark:text-amber-400">
                <p className="font-medium">Dispatch failed</p>
                <p className="text-xs mt-1 opacity-80">{dispatchError}</p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-md border border-muted p-3">
              <XCircle className="h-4 w-4 text-muted-foreground shrink-0" />
              <span className="text-sm text-muted-foreground">No agent configured</span>
            </div>
          )}
        </div>

        {/* Caller Agent (Voila Simulator) Status */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-muted-foreground">
            Caller Agent (Voila Simulator)
          </label>
          {callerAgentSpawned === true ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2 rounded-md border border-green-500/50 bg-green-500/10 p-3">
                <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400 shrink-0" />
                <span className="text-sm text-green-600 dark:text-green-400">
                  Caller agent spawned
                </span>
              </div>
              {/* Health check status */}
              {healthStatus ? (
                healthStatus.callerAgentConnected ? (
                  <div className="flex items-center gap-2 rounded-md border border-green-500/50 bg-green-500/10 p-3">
                    <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400 shrink-0" />
                    <div className="text-sm text-green-600 dark:text-green-400">
                      Connected to room
                      {healthStatus.participants.callerAgent && (
                        <span className="ml-2 text-xs opacity-70 font-mono">
                          ({healthStatus.participants.callerAgent.state})
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-md border border-amber-500/50 bg-amber-500/10 p-3">
                    <Loader2 className="h-4 w-4 text-amber-600 dark:text-amber-400 animate-spin shrink-0" />
                    <span className="text-sm text-amber-600 dark:text-amber-400">
                      Waiting for caller to join room...
                    </span>
                  </div>
                )
              ) : healthLoading ? (
                <div className="flex items-center gap-2 rounded-md border border-muted p-3">
                  <Loader2 className="h-4 w-4 text-muted-foreground animate-spin shrink-0" />
                  <span className="text-sm text-muted-foreground">Checking status...</span>
                </div>
              ) : null}
            </div>
          ) : callerAgentError ? (
            <div className="flex items-start gap-2 rounded-md border border-red-500/50 bg-red-500/10 p-3">
              <XCircle className="h-4 w-4 mt-0.5 text-red-600 dark:text-red-400 shrink-0" />
              <div className="text-sm text-red-600 dark:text-red-400">
                <p className="font-medium">Caller agent failed to start</p>
                <p className="text-xs mt-1 opacity-80 font-mono">{callerAgentError}</p>
              </div>
            </div>
          ) : callerAgentSpawned === false ? (
            <div className="flex items-center gap-2 rounded-md border border-red-500/50 bg-red-500/10 p-3">
              <XCircle className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0" />
              <span className="text-sm text-red-600 dark:text-red-400">
                Caller agent failed to spawn
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-md border border-muted p-3">
              <Loader2 className="h-4 w-4 text-muted-foreground animate-spin shrink-0" />
              <span className="text-sm text-muted-foreground">Spawning caller agent...</span>
            </div>
          )}
        </div>

        {/* Help text */}
        <div className={`rounded-md border p-3 text-sm ${
          healthStatus?.bothReady
            ? "border-green-500/50 bg-green-500/10 text-green-600 dark:text-green-400"
            : dispatchError || callerAgentError
              ? "border-red-500/50 bg-red-500/10 text-red-600 dark:text-red-400"
              : "border-blue-500/50 bg-blue-500/10 text-blue-600 dark:text-blue-400"
        }`}>
          {getHelpText()}
        </div>

        {/* Debug info */}
        <details className="text-xs">
          <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
            Debug Info
          </summary>
          <div className="mt-2 space-y-1 rounded bg-muted p-2 font-mono">
            <p>Room: {roomName}</p>
            <p>Status: {status}</p>
            <p>Dispatch ID: {dispatchId || "none"}</p>
            <p>Dispatch Error: {dispatchError || "none"}</p>
            <p>Caller Spawned: {callerAgentSpawned?.toString() || "null"}</p>
            <p>Caller Error: {callerAgentError || "none"}</p>
            {healthStatus && (
              <>
                <p>User Agent Connected: {healthStatus.userAgentConnected.toString()}</p>
                <p>Caller Agent Connected: {healthStatus.callerAgentConnected.toString()}</p>
                <p>Both Ready: {healthStatus.bothReady.toString()}</p>
              </>
            )}
          </div>
        </details>
      </CardContent>
    </Card>
  );
}
