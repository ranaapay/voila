"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  ChevronRight,
  Loader2,
  MessageCircle,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/hardware/glass-card";
import { LedIndicator } from "@/components/hardware/led-indicator";
import { cn } from "@/lib/utils";
import type { LedStatus } from "@/lib/utils";

interface Turn {
  role: "caller" | "agent";
  content: string;
  timestamp: string;
}

type SessionStatus = "pending" | "connecting" | "active" | "ended" | "failed";

interface SessionData {
  id: string;
  scenarioId: string | null;
  scenarioName: string;
  status: SessionStatus;
  turnCount: number;
  liveTranscript: Turn[];
  errorMessage: string | null;
}

interface RunSessionsOverviewProps {
  testRunId: string;
  sessions: SessionData[];
}

interface HealthStatus {
  userAgentConnected: boolean;
  callerAgentConnected: boolean;
  bothReady: boolean;
}

const sessionStatusToLed: Record<SessionStatus, LedStatus> = {
  pending: "pending",
  connecting: "connecting",
  active: "active",
  ended: "completed",
  failed: "failed",
};

const statusText: Record<SessionStatus, string> = {
  pending: "Waiting to start...",
  connecting: "Agents connecting...",
  active: "Conversation active",
  ended: "Completed",
  failed: "Failed",
};

function SessionCard({
  session: initialSession,
  onStatusChange,
}: {
  session: SessionData;
  onStatusChange: (sessionId: string, status: SessionStatus) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [status, setStatus] = useState(initialSession.status);
  const [turnCount, setTurnCount] = useState(initialSession.turnCount);
  const [transcript, setTranscript] = useState<Turn[]>(
    initialSession.liveTranscript
  );
  const [errorMessage, setErrorMessage] = useState(
    initialSession.errorMessage
  );
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);

  const isTerminal = status === "ended" || status === "failed";

  // Auto-scroll transcript
  useEffect(() => {
    if (transcriptRef.current) {
      transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight;
    }
  }, [transcript]);

  // SSE connection
  useEffect(() => {
    if (isTerminal) return;

    const eventSource = new EventSource(
      `/api/realtime/sessions/${initialSession.id}/events`
    );

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);

        switch (data.type) {
          case "connected":
            setStatus(data.payload.status);
            setTurnCount(data.payload.turnCount);
            onStatusChange(initialSession.id, data.payload.status);
            break;

          case "session_started":
            setStatus("active");
            onStatusChange(initialSession.id, "active");
            break;

          case "turn_completed":
            setTranscript((prev) => [
              ...prev,
              {
                role: data.payload.role,
                content: data.payload.content,
                timestamp: data.payload.timestamp,
              },
            ]);
            setTurnCount(data.payload.turnCount);
            break;

          case "session_ended":
            setStatus("ended");
            onStatusChange(initialSession.id, "ended");
            eventSource.close();
            break;

          case "error":
            if (data.payload.status === "failed") {
              setStatus("failed");
              setErrorMessage(data.payload.errorMessage);
              onStatusChange(initialSession.id, "failed");
              eventSource.close();
            }
            break;

          case "status_changed":
            setStatus(data.payload.status);
            onStatusChange(initialSession.id, data.payload.status);
            break;
        }
      } catch (e) {
        console.error("Failed to parse SSE event:", e);
      }
    };

    eventSource.onerror = () => {
      eventSource.close();
    };

    return () => {
      eventSource.close();
    };
  }, [initialSession.id, isTerminal, onStatusChange]);

  // Health polling (only while expanded + not terminal)
  useEffect(() => {
    if (!expanded || isTerminal) return;

    const fetchHealth = async () => {
      try {
        const res = await fetch(
          `/api/realtime/sessions/${initialSession.id}/health`
        );
        if (res.ok) {
          const data = await res.json();
          setHealth(data);
        }
      } catch {
        // ignore
      }
    };

    fetchHealth();
    const interval = setInterval(fetchHealth, 2000);
    return () => clearInterval(interval);
  }, [initialSession.id, expanded, isTerminal]);

  return (
    <GlassCard className="!p-0 !min-h-0 overflow-hidden">
      {/* Collapsed header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center gap-3 px-5 py-4 text-left transition-colors hover:bg-white/[0.02]"
      >
        {expanded ? (
          <ChevronDown className="h-4 w-4 text-[#666] shrink-0" />
        ) : (
          <ChevronRight className="h-4 w-4 text-[#666] shrink-0" />
        )}

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-[#E0E0E0] truncate">
              {initialSession.scenarioName}
            </span>
          </div>
          <div className="flex items-center gap-3 mt-0.5">
            <span className="text-xs text-[#666]">{statusText[status]}</span>
            {turnCount > 0 && (
              <span className="text-xs text-[#555] flex items-center gap-1">
                <MessageCircle className="h-3 w-3" />
                {turnCount} turn{turnCount !== 1 ? "s" : ""}
              </span>
            )}
          </div>
        </div>

        <LedIndicator status={sessionStatusToLed[status]} />
      </button>

      {/* Expanded content */}
      {expanded && (
        <div className="border-t border-white/[0.06] px-5 py-4 space-y-4">
          {/* Agent connection status */}
          {!isTerminal && (
            <div className="space-y-2">
              <span className="text-[10px] font-semibold uppercase tracking-[0.5px] text-[#555]">
                Agent Status
              </span>
              <div className="grid grid-cols-2 gap-2">
                <div
                  className={cn(
                    "flex items-center gap-2 rounded-md border px-3 py-2 text-xs",
                    health?.userAgentConnected
                      ? "border-green-500/30 bg-green-500/5 text-green-400"
                      : "border-white/[0.06] text-[#666]"
                  )}
                >
                  {health?.userAgentConnected ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                  )}
                  Support Agent:{" "}
                  {health?.userAgentConnected ? "Connected" : "Waiting..."}
                </div>
                <div
                  className={cn(
                    "flex items-center gap-2 rounded-md border px-3 py-2 text-xs",
                    health?.callerAgentConnected
                      ? "border-green-500/30 bg-green-500/5 text-green-400"
                      : "border-white/[0.06] text-[#666]"
                  )}
                >
                  {health?.callerAgentConnected ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                  )}
                  Caller Agent:{" "}
                  {health?.callerAgentConnected ? "Connected" : "Waiting..."}
                </div>
              </div>
            </div>
          )}

          {/* Error message */}
          {errorMessage && (
            <div className="flex items-center gap-2 rounded-md border border-red-500/30 bg-red-500/5 px-3 py-2 text-xs text-red-400">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              {errorMessage}
            </div>
          )}

          {/* Live transcript */}
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-[0.5px] text-[#555]">
              Transcript
            </span>
            <div
              ref={transcriptRef}
              className="mt-2 h-48 overflow-y-auto rounded-md border border-white/[0.06] bg-[#0e0e10] p-3 space-y-3"
            >
              {transcript.length === 0 ? (
                <p className="text-center text-xs text-[#555] py-8">
                  {isTerminal
                    ? "No messages recorded"
                    : "Waiting for conversation to start..."}
                </p>
              ) : (
                transcript.map((turn, idx) => (
                  <div
                    key={idx}
                    className={cn(
                      "flex",
                      turn.role === "caller" ? "justify-start" : "justify-end"
                    )}
                  >
                    <div
                      className={cn(
                        "max-w-[80%] rounded-lg px-3 py-2 text-xs",
                        turn.role === "caller"
                          ? "bg-[#1d1d20] text-[#E0E0E0]"
                          : "bg-[#2a2a2e] text-[#E0E0E0]"
                      )}
                    >
                      <p className="text-[10px] font-medium mb-0.5 opacity-50">
                        {turn.role === "caller" ? "Caller" : "Agent"}
                      </p>
                      <p>{turn.content}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </GlassCard>
  );
}

export function RunSessionsOverview({
  testRunId,
  sessions,
}: RunSessionsOverviewProps) {
  const router = useRouter();
  const [statuses, setStatuses] = useState<Record<string, SessionStatus>>(
    () => {
      const map: Record<string, SessionStatus> = {};
      for (const s of sessions) {
        map[s.id] = s.status;
      }
      return map;
    }
  );

  const handleStatusChange = useCallback(
    (sessionId: string, newStatus: SessionStatus) => {
      setStatuses((prev) => ({ ...prev, [sessionId]: newStatus }));
    },
    []
  );

  const runningCount = Object.values(statuses).filter(
    (s) => s === "pending" || s === "connecting" || s === "active"
  ).length;

  const allDone = runningCount === 0;

  return (
    <div className="space-y-4">
      <div className="hw-section-title">Live Sessions</div>

      <div className="space-y-3">
        {sessions.map((session) => (
          <SessionCard
            key={session.id}
            session={session}
            onStatusChange={handleStatusChange}
          />
        ))}
      </div>

      {/* See Results button */}
      <div className="pt-2">
        <Button
          size="lg"
          className="w-full"
          disabled={!allDone}
          onClick={() => router.refresh()}
        >
          {allDone ? (
            <>
              See Results
              <ArrowRight className="ml-2 h-4 w-4" />
            </>
          ) : (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Waiting for {runningCount} session
              {runningCount !== 1 ? "s" : ""}...
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
