"use client";

import Link from "next/link";
import { Plus, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScenarioCard } from "@/components/scenarios/scenario-card";
import { GenerationDialog } from "@/components/scenarios/generation-dialog";

interface Scenario {
  id: string;
  name: string;
  description: string | null;
  goal: string;
  maxTurns: number;
  tags: string[] | null;
}

interface AgentScenariosTabProps {
  agentId: string;
  scenarios: Scenario[];
}

export function AgentScenariosTab({ agentId, scenarios }: AgentScenariosTabProps) {
  if (scenarios.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-[#555]">
        <FileText className="h-10 w-10 mb-3" />
        <p className="text-sm">No scenarios yet.</p>
        <p className="text-xs text-[#444] mt-1 mb-4">Create test scenarios to define how this agent should be evaluated.</p>
        <div className="flex items-center gap-2">
          <Button asChild size="sm">
            <Link href={`/agents/${agentId}/scenarios/new`}>
              <Plus className="h-4 w-4 mr-1" />
              Add Scenario
            </Link>
          </Button>
          <GenerationDialog agentId={agentId} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end gap-2">
        <GenerationDialog agentId={agentId} />
        <Button asChild size="sm">
          <Link href={`/agents/${agentId}/scenarios/new`}>
            <Plus className="h-4 w-4 mr-1" />
            Add Scenario
          </Link>
        </Button>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {scenarios.map((scenario) => (
          <ScenarioCard
            key={scenario.id}
            scenario={scenario}
            hrefOverride={`/agents/${agentId}/scenarios/${scenario.id}`}
          />
        ))}
      </div>
    </div>
  );
}
