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
import { getAgents } from "../../agents/actions";
import { getScenarios } from "../../scenarios/actions";
import { createTestRun } from "../actions";

export default async function NewRunPage() {
  const agents = await getAgents();
  const scenarios = await getScenarios();

  return (
    <div className="max-w-2xl">
      <h1 className="text-3xl font-bold tracking-tight">Create Voice Test</h1>
      <p className="mt-2 mb-6 text-muted-foreground">
        Test your LiveKit voice agent with different scenarios and personas.
      </p>

      <Card>
        <CardHeader>
          <CardTitle>New Voice Test</CardTitle>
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
              <Label htmlFor="livekitAgentName">Your LiveKit Agent Name</Label>
              <Input
                id="livekitAgentName"
                name="livekitAgentName"
                placeholder="e.g., my-voice-agent"
                required
              />
              <p className="text-xs text-muted-foreground">
                The name of your LiveKit Cloud agent. Make sure your agent is running before starting the test.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="agentId">Agent (Test Persona)</Label>
              {agents.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No agents found. Create an agent first.
                </p>
              ) : (
                <Select name="agentId" required>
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
              Create Voice Test Run
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
