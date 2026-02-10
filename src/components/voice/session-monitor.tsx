"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Square, Clock, MessageCircle, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface Turn {
  role: "caller" | "agent";
  content: string;
  timestamp: string;
}

interface SessionMonitorProps {
  sessionId: string;
  initialStatus: "pending" | "connecting" | "active" | "ended" | "failed";
  initialTurnCount: number;
  initialTranscript: Turn[];
  onSessionEnd?: (conversationId: string | null) => void;
}

export function SessionMonitor({
  sessionId,
  initialStatus,
  initialTurnCount,
  initialTranscript,
  onSessionEnd,
}: SessionMonitorProps) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [turnCount, setTurnCount] = useState(initialTurnCount);
  const [transcript, setTranscript] = useState<Turn[]>(initialTranscript);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [stopping, setStopping] = useState(false);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const startTimeRef = useRef<number | null>(null);

  // Auto-scroll transcript
  useEffect(() => {
    if (transcriptRef.current) {
      transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight;
    }
  }, [transcript]);

  // Duration timer
  useEffect(() => {
    if (status === "active" && !startTimeRef.current) {
      startTimeRef.current = Date.now();
    }

    if (status !== "active" && status !== "connecting") {
      return;
    }

    const timer = setInterval(() => {
      if (startTimeRef.current) {
        setDuration(Math.floor((Date.now() - startTimeRef.current) / 1000));
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [status]);

  // SSE connection
  useEffect(() => {
    if (status === "ended" || status === "failed") {
      return;
    }

    const eventSource = new EventSource(
      `/api/realtime/sessions/${sessionId}/events`
    );

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);

        switch (data.type) {
          case "connected":
            setStatus(data.payload.status);
            setTurnCount(data.payload.turnCount);
            break;

          case "session_started":
            setStatus("active");
            startTimeRef.current = Date.now();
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
            eventSource.close();
            if (onSessionEnd) {
              onSessionEnd(data.payload.conversationId);
            }
            router.refresh();
            break;

          case "error":
            if (data.payload.status === "failed") {
              setStatus("failed");
              setError(data.payload.errorMessage);
              eventSource.close();
            }
            break;

          case "status_changed":
            setStatus(data.payload.status);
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
  }, [sessionId, status, onSessionEnd, router]);

  const handleStop = async () => {
    setStopping(true);
    try {
      const res = await fetch(`/api/realtime/sessions/${sessionId}/stop`, {
        method: "POST",
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to stop session");
      }

      const data = await res.json();
      setStatus("ended");
      if (onSessionEnd) {
        onSessionEnd(data.conversationId);
      }
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to stop session");
    } finally {
      setStopping(false);
    }
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const statusVariant = {
    pending: "secondary",
    connecting: "secondary",
    active: "default",
    ended: "outline",
    failed: "destructive",
  } as const;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">Live Session</CardTitle>
          <div className="flex items-center gap-2">
            {status === "active" && (
              <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Clock className="h-4 w-4" />
                {formatDuration(duration)}
              </div>
            )}
            <Badge variant={statusVariant[status]}>
              {status === "active" && (
                <span className="mr-1.5 h-2 w-2 animate-pulse rounded-full bg-green-500" />
              )}
              {status}
            </Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Stats */}
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <MessageCircle className="h-4 w-4" />
            {turnCount} turn{turnCount !== 1 ? "s" : ""}
          </div>
        </div>

        {/* Transcript */}
        <div
          ref={transcriptRef}
          className="h-64 overflow-y-auto rounded-md border bg-muted/50 p-3 space-y-3"
        >
          {transcript.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground py-8">
              {status === "pending" || status === "connecting"
                ? "Waiting for conversation to start..."
                : "No messages yet"}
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
                    "max-w-[80%] rounded-lg px-3 py-2 text-sm",
                    turn.role === "caller"
                      ? "bg-muted text-foreground"
                      : "bg-primary text-primary-foreground"
                  )}
                >
                  <p className="text-xs font-medium mb-1 opacity-70">
                    {turn.role === "caller" ? "Caller" : "Agent"}
                  </p>
                  <p>{turn.content}</p>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Error */}
        {error && (
          <div className="flex items-center gap-2 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        {/* Controls */}
        {(status === "active" || status === "connecting") && (
          <Button
            variant="destructive"
            className="w-full"
            onClick={handleStop}
            disabled={stopping}
          >
            <Square className="mr-2 h-4 w-4" />
            {stopping ? "Stopping..." : "Stop Session"}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
