"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Play, Bot, FileText, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/hardware/glass-card";

interface RunPendingOverviewProps {
  testRunId: string;
  agentId: string;
  agent: { name: string; model: string };
  scenarios: { id: string; name: string }[];
}

export function RunPendingOverview({
  testRunId,
  agentId,
  agent,
  scenarios,
}: RunPendingOverviewProps) {
  const router = useRouter();
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRunAll = async () => {
    setIsStarting(true);
    setError(null);

    try {
      for (const scenario of scenarios) {
        const createRes = await fetch("/api/realtime/sessions/create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ testRunId, scenarioId: scenario.id, agentId }),
        });

        if (!createRes.ok) {
          const data = await createRes.json();
          throw new Error(data.error || `Failed to create session for "${scenario.name}"`);
        }

        const { sessionId } = await createRes.json();

        const startRes = await fetch(`/api/realtime/sessions/${sessionId}/start`, {
          method: "POST",
        });

        if (!startRes.ok) {
          const data = await startRes.json();
          throw new Error(data.error || `Failed to start session for "${scenario.name}"`);
        }
      }

      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to start sessions");
      setIsStarting(false);
    }
  };

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <GlassCard className="!min-h-0 !p-5 space-y-3">
          <div className="flex items-center gap-2 text-[#999]">
            <Bot className="h-4 w-4" />
            <span className="text-xs font-semibold uppercase tracking-[0.5px]">Agent</span>
          </div>
          <div>
            <p className="text-[#E0E0E0] font-medium">{agent.name}</p>
            <p className="text-sm text-[#666] mt-0.5">{agent.model}</p>
          </div>
        </GlassCard>

        <GlassCard className="!min-h-0 !p-5 space-y-3">
          <div className="flex items-center gap-2 text-[#999]">
            <FileText className="h-4 w-4" />
            <span className="text-xs font-semibold uppercase tracking-[0.5px]">
              Scenarios ({scenarios.length})
            </span>
          </div>
          <ul className="space-y-1">
            {scenarios.map((s) => (
              <li key={s.id} className="text-sm text-[#E0E0E0]">
                {s.name}
              </li>
            ))}
          </ul>
        </GlassCard>
      </div>

      <Button
        size="lg"
        className="w-full"
        onClick={handleRunAll}
        disabled={isStarting || scenarios.length === 0}
      >
        {isStarting ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Starting tests...
          </>
        ) : (
          <>
            <Play className="mr-2 h-4 w-4" />
            Run Tests
          </>
        )}
      </Button>
    </div>
  );
}
