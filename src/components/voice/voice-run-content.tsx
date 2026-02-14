"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Mic, Play, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AgentConnectionPanel } from "./agent-connection-panel";
import { SessionMonitor } from "./session-monitor";
import Link from "next/link";

interface Scenario {
  id: string;
  name: string;
}

interface Session {
  id: string;
  scenarioId: string | null;
  roomName: string;
  status: "pending" | "connecting" | "active" | "ended" | "failed";
  agentConnectionUrl: string | null;
  agentToken: string | null;
  turnCount: number;
  liveTranscript: Array<{
    role: "caller" | "agent";
    content: string;
    timestamp: string;
  }>;
  conversationId: string | null;
  errorMessage: string | null;
  dispatchedAgentName: string | null;
  dispatchId: string | null;
  dispatchError: string | null;
  callerAgentSpawned: boolean | null;
  callerAgentError: string | null;
}

interface VoiceRunContentProps {
  testRunId: string;
  agentId: string;
  scenarios: Scenario[];
  sessions: Session[];
}

export function VoiceRunContent({
  testRunId,
  agentId,
  scenarios,
  sessions,
}: VoiceRunContentProps) {
  const router = useRouter();
  const [creatingSession, setCreatingSession] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Map sessions by scenario
  const sessionsByScenario = new Map<string, Session>();
  for (const session of sessions) {
    if (session.scenarioId) {
      // Use the most recent session for each scenario
      const existing = sessionsByScenario.get(session.scenarioId);
      if (!existing) {
        sessionsByScenario.set(session.scenarioId, session);
      }
    }
  }

  const handleStartSession = async (scenarioId: string) => {
    setCreatingSession(scenarioId);
    setError(null);

    try {
      // Step 1: Create the session
      const createRes = await fetch("/api/realtime/sessions/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          testRunId,
          scenarioId,
          agentId,
        }),
      });

      if (!createRes.ok) {
        const data = await createRes.json();
        throw new Error(data.error || "Failed to create session");
      }

      const { sessionId } = await createRes.json();

      // Step 2: Start the session (spawns caller agent)
      const startRes = await fetch(`/api/realtime/sessions/${sessionId}/start`, {
        method: "POST",
      });

      if (!startRes.ok) {
        const data = await startRes.json();
        throw new Error(data.error || "Failed to start session");
      }

      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create session");
    } finally {
      setCreatingSession(null);
    }
  };

  if (scenarios.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <p className="text-muted-foreground">
            No scenarios linked to this test run.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <Tabs defaultValue={scenarios[0]?.id} className="w-full">
        <TabsList className="w-full justify-start overflow-x-auto">
          {scenarios.map((scenario) => {
            const session = sessionsByScenario.get(scenario.id);
            return (
              <TabsTrigger
                key={scenario.id}
                value={scenario.id}
                className="flex items-center gap-2"
              >
                {scenario.name}
                {session && (
                  <Badge
                    variant={
                      session.status === "active"
                        ? "default"
                        : session.status === "ended"
                          ? "outline"
                          : session.status === "failed"
                            ? "destructive"
                            : "secondary"
                    }
                    className="text-xs"
                  >
                    {session.status}
                  </Badge>
                )}
              </TabsTrigger>
            );
          })}
        </TabsList>

        {scenarios.map((scenario) => {
          const session = sessionsByScenario.get(scenario.id);

          return (
            <TabsContent key={scenario.id} value={scenario.id} className="mt-4">
              <div className="space-y-4">
                {!session ? (
                  // No session yet - show start button
                  <Card>
                    <CardContent className="py-8 text-center space-y-4">
                      <div className="flex justify-center">
                        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
                          <Mic className="h-8 w-8 text-muted-foreground" />
                        </div>
                      </div>
                      <div>
                        <h3 className="font-medium">Start Voice Test</h3>
                        <p className="text-sm text-muted-foreground mt-1">
                          Create a voice session for this scenario
                        </p>
                      </div>
                      <Button
                        onClick={() => handleStartSession(scenario.id)}
                        disabled={creatingSession === scenario.id}
                      >
                        <Play className="mr-2 h-4 w-4" />
                        {creatingSession === scenario.id
                          ? "Creating..."
                          : "Start Voice Test"}
                      </Button>
                    </CardContent>
                  </Card>
                ) : (
                  // Session exists - show connection panel and monitor
                  <div className="grid gap-4 lg:grid-cols-2">
                    <AgentConnectionPanel
                      sessionId={session.id}
                      roomName={session.roomName}
                      status={session.status}
                      dispatchedAgentName={session.dispatchedAgentName}
                      dispatchId={session.dispatchId}
                      dispatchError={session.dispatchError}
                      callerAgentSpawned={session.callerAgentSpawned}
                      callerAgentError={session.callerAgentError}
                    />

                    <SessionMonitor
                      sessionId={session.id}
                      initialStatus={session.status}
                      initialTurnCount={session.turnCount}
                      initialTranscript={session.liveTranscript || []}
                    />
                  </div>
                )}

                {/* Link to conversation when completed */}
                {session?.status === "ended" && session.conversationId && (
                  <Card>
                    <CardContent className="py-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium">Session Complete</p>
                          <p className="text-sm text-muted-foreground">
                            Voice test finished with {session.turnCount} turns
                          </p>
                        </div>
                        <Link href={`/conversations/${session.conversationId}`}>
                          <Button variant="outline" size="sm">
                            View Results
                            <ExternalLink className="ml-2 h-4 w-4" />
                          </Button>
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Error state */}
                {session?.status === "failed" && session.errorMessage && (
                  <Card className="border-destructive/50">
                    <CardContent className="py-4">
                      <p className="text-sm text-destructive">
                        Session failed: {session.errorMessage}
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-3"
                        onClick={() => handleStartSession(scenario.id)}
                        disabled={creatingSession === scenario.id}
                      >
                        Retry Voice Test
                      </Button>
                    </CardContent>
                  </Card>
                )}
              </div>
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}
