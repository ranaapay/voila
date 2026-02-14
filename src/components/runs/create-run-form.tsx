"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScenarioSelector } from "@/components/runs/scenario-selector";
import { Loader2 } from "lucide-react";

interface Agent {
  id: string;
  name: string;
  model: string;
}

interface Scenario {
  id: string;
  name: string;
  description: string | null;
  goal: string;
  maxTurns: number;
  tags: string[] | null;
}

interface CreateRunFormProps {
  agents: Agent[];
  preselectedAgentId?: string;
  initialScenarios?: Scenario[];
  createAction: (formData: FormData) => Promise<void>;
}

export function CreateRunForm({
  agents,
  preselectedAgentId,
  initialScenarios = [],
  createAction,
}: CreateRunFormProps) {
  const router = useRouter();
  const [selectedAgentId, setSelectedAgentId] = useState(preselectedAgentId || "");
  const [scenarios, setScenarios] = useState<Scenario[]>(initialScenarios);
  const [loadingScenarios, setLoadingScenarios] = useState(false);

  // Fetch scenarios when agent changes
  useEffect(() => {
    if (!selectedAgentId) {
      setScenarios([]);
      return;
    }

    // Skip fetch if we already have scenarios for this agent (initial load)
    if (preselectedAgentId === selectedAgentId && initialScenarios.length > 0) {
      return;
    }

    setLoadingScenarios(true);
    fetch(`/api/agents/${selectedAgentId}/scenarios`)
      .then((res) => res.json())
      .then((data) => {
        setScenarios(data.scenarios || []);
      })
      .catch(() => {
        setScenarios([]);
      })
      .finally(() => {
        setLoadingScenarios(false);
      });
  }, [selectedAgentId, preselectedAgentId, initialScenarios.length]);

  return (
    <form action={createAction} className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="name">Run Name</Label>
        <Input
          id="name"
          name="name"
          placeholder="e.g., Customer Support Agent - v1 baseline"
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="agentId">Agent</Label>
        {agents.length === 0 ? (
          <p className="text-sm text-[#555]">
            No agents found. Create an agent first.
          </p>
        ) : (
          <Select
            name="agentId"
            required
            value={selectedAgentId}
            onValueChange={setSelectedAgentId}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select an agent" />
            </SelectTrigger>
            <SelectContent>
              {agents.map((agent) => (
                <SelectItem key={agent.id} value={agent.id}>
                  {agent.name} ({agent.model})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      <div className="space-y-2">
        <Label>Scenarios</Label>
        {!selectedAgentId ? (
          <p className="text-sm text-[#555]">Select an agent first.</p>
        ) : loadingScenarios ? (
          <div className="flex items-center gap-2 text-sm text-[#666]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading scenarios...
          </div>
        ) : scenarios.length === 0 ? (
          <div className="space-y-2">
            <p className="text-sm text-[#555]">
              No scenarios found for this agent.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => router.push(`/agents/${selectedAgentId}/scenarios/new`)}
            >
              Create Scenario
            </Button>
          </div>
        ) : (
          <ScenarioSelector scenarios={scenarios} />
        )}
      </div>

      <input type="hidden" name="mode" value="voice" />

      <Button
        type="submit"
        className="w-full"
        disabled={agents.length === 0 || scenarios.length === 0 || !selectedAgentId}
      >
        Create Test Run
      </Button>
    </form>
  );
}
