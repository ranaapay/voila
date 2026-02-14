"use client";

import Link from "next/link";
import { Plus, FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getRunLedStatus } from "@/lib/utils";
import { RackModule, RackModuleHeader, RackModuleBody, InfoRow } from "@/components/hardware/rack-module";
import { RackModuleFooter } from "@/components/hardware/rack-module";
import { LedIndicator } from "@/components/hardware/led-indicator";
import { LcdStrip } from "@/components/hardware/lcd-strip";

interface Run {
  id: string;
  name: string;
  status: string;
  totalConversations: number;
  completedConversations: number;
  aggregateScore: number | null;
  createdAt: Date | null;
}

interface AgentRunsTabProps {
  agentId: string;
  runs: Run[];
}

export function AgentRunsTab({ agentId, runs }: AgentRunsTabProps) {
  if (runs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-[#555]">
        <FlaskConical className="h-10 w-10 mb-3" />
        <p className="text-sm">No test runs yet.</p>
        <p className="text-xs text-[#444] mt-1 mb-4">Run tests to evaluate your agent against scenarios.</p>
        <Button asChild size="sm">
          <Link href={`/runs/new?agentId=${agentId}`}>
            <Plus className="h-4 w-4 mr-1" />
            New Test Run
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button asChild size="sm">
          <Link href={`/runs/new?agentId=${agentId}`}>
            <Plus className="h-4 w-4 mr-1" />
            New Test Run
          </Link>
        </Button>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {runs.map((run) => (
          <Link key={run.id} href={`/runs/${run.id}`}>
            <RackModule className="cursor-pointer">
              <RackModuleHeader>
                <span className="text-[15px] font-semibold text-[#E0E0E0] tracking-[0.2px]">
                  {run.name}
                </span>
                <LedIndicator status={getRunLedStatus(run.status)} label={run.status} />
              </RackModuleHeader>
              <RackModuleBody>
                {run.aggregateScore !== null && (
                  <InfoRow
                    label="Score"
                    value={
                      <span className={run.aggregateScore >= 6 ? "text-green-500" : "text-hw-red"}>
                        {run.aggregateScore.toFixed(1)}
                      </span>
                    }
                  />
                )}
                <InfoRow
                  label="Created"
                  value={
                    run.createdAt
                      ? new Date(run.createdAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                        })
                      : "-"
                  }
                />
              </RackModuleBody>
              <RackModuleFooter>
                <LcdStrip
                  label="CONVOS"
                  value={`${String(run.completedConversations).padStart(2, "0")}/${String(run.totalConversations).padStart(2, "0")}`}
                />
              </RackModuleFooter>
            </RackModule>
          </Link>
        ))}
      </div>
    </div>
  );
}
