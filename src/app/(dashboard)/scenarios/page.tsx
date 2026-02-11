import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ScenarioCard } from "@/components/scenarios/scenario-card";
import { GenerationDialog } from "@/components/scenarios/generation-dialog";
import { getScenarios } from "./actions";
import { getAgents } from "../agents/actions";
import { Plus } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function ScenariosPage() {
  const scenarios = await getScenarios();
  const agents = await getAgents();

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Scenarios</h1>
          <p className="mt-2 text-muted-foreground">
            Define test scenarios with personas and goals.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <GenerationDialog agents={agents} />
          <Button asChild>
            <Link href="/scenarios/new">
              <Plus className="mr-2 h-4 w-4" />
              New Scenario
            </Link>
          </Button>
        </div>
      </div>

      {scenarios.length === 0 ? (
        <div className="mt-12 flex flex-col items-center justify-center rounded-lg border border-dashed p-12 text-center">
          <p className="text-lg font-medium">No scenarios yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Create your first test scenario to get started.
          </p>
          <Button asChild className="mt-4">
            <Link href="/scenarios/new">
              <Plus className="mr-2 h-4 w-4" />
              Create Scenario
            </Link>
          </Button>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {scenarios.map((scenario) => (
            <ScenarioCard key={scenario.id} scenario={scenario} />
          ))}
        </div>
      )}
    </div>
  );
}
