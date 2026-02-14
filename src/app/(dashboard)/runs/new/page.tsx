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
  searchParams: Promise<{ agentId?: string }>;
}) {
  const { agentId: preselectedAgentId } = await searchParams;
  const agents = await getAgents();

  // If an agent is pre-selected, fetch only that agent's scenarios; otherwise fetch all
  const scenarios = preselectedAgentId
    ? await getScenariosForAgent(preselectedAgentId)
    : await getScenarios();

  return (
    <div className="max-w-2xl">
      <h1 className="text-3xl font-light tracking-tight text-[#E0E0E0]">
        Create Test Run
      </h1>
      <p className="mt-2 mb-6 text-[#666]">
        Test your agent with different scenarios and personas.
      </p>

      <Card>
        <CardHeader>
          <CardTitle>New Test Run</CardTitle>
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

            <input type="hidden" name="mode" value="voice" />

            <Button
              type="submit"
              className="w-full"
              disabled={agents.length === 0 || scenarios.length === 0}
            >
              Create Test Run
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
