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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScenarioSelector } from "@/components/runs/scenario-selector";
import { getAgents, getScenariosForAgent } from "../../agents/actions";
import { getScenarios } from "../../scenarios/actions";
import { createTestRun } from "../actions";

export const dynamic = "force-dynamic";

export default async function NewRunPage({
  searchParams,
}: {
  searchParams: Promise<{ agentId?: string; mode?: string }>;
}) {
  const { agentId: preselectedAgentId, mode: modeParam } = await searchParams;
  const agents = await getAgents();

  // If an agent is pre-selected, fetch only that agent's scenarios; otherwise fetch all
  const scenarios = preselectedAgentId
    ? await getScenariosForAgent(preselectedAgentId)
    : await getScenarios();

  const isVoiceMode = modeParam === "voice";

  return (
    <div className="max-w-2xl">
      <h1 className="text-3xl font-light tracking-tight text-[#E0E0E0]">
        {isVoiceMode ? "Create Voice Test" : "Create Test Run"}
      </h1>
      <p className="mt-2 mb-6 text-[#666]">
        {isVoiceMode
          ? "Test your LiveKit voice agent with different scenarios and personas."
          : "Test your agent with different scenarios and personas."
        }
      </p>

      <Card>
        <CardHeader>
          <CardTitle>{isVoiceMode ? "New Voice Test" : "New Test Run"}</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={createTestRun} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="name">Run Name</Label>
              <Input
                id="name"
                name="name"
                placeholder="e.g., Customer Support Agent - v1 baseline"
                required
              />
            </div>

            {isVoiceMode && (
              <div className="rounded-md border border-blue-500/50 bg-blue-500/10 p-3 text-sm text-blue-600 dark:text-blue-400">
                <p className="font-medium">Local Voice Testing</p>
                <p className="text-xs mt-1 opacity-80">
                  Both support and caller agents run locally using Freya TTS streaming.
                  No LiveKit Cloud agent dispatch required.
                </p>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="agentId">Agent (Test Persona)</Label>
              {agents.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No agents found. Create an agent first.
                </p>
              ) : (
                <Select name="agentId" required defaultValue={preselectedAgentId}>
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
              {scenarios.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No scenarios found. Create scenarios first.
                </p>
              ) : (
                <ScenarioSelector scenarios={scenarios} />
              )}
            </div>

            {isVoiceMode && (
              <input type="hidden" name="mode" value="voice" />
            )}

            <Button
              type="submit"
              className="w-full"
              disabled={agents.length === 0 || scenarios.length === 0}
            >
              {isVoiceMode ? "Create Voice Test Run" : "Create Test Run"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
