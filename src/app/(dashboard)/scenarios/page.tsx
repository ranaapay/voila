import { ScenarioCard } from "@/components/scenarios/scenario-card";
import { GenerationDialog } from "@/components/scenarios/generation-dialog";
import { Button } from "@/components/ui/button";
import { getScenarios } from "./actions";
import { getAgents } from "../agents/actions";
import { Plus } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function ScenariosPage() {
  const scenarios = await getScenarios();
  const agents = await getAgents();

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-light tracking-tight text-[#E0E0E0]">Scenarios</h1>
          <p className="mt-2 text-[#666]">
            Define test scenarios with personas and goals.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <GenerationDialog agents={agents} />
          <Button asChild>
            <Link href="/scenarios/new">
              <Plus className="h-4 w-4" />
              New Scenario
            </Link>
          </Button>
        </div>
      </div>

      {scenarios.length === 0 ? (
        <div className="mt-12 glass-bezel text-center py-12">
          <p className="text-[15px] font-medium text-[#A0A0A0]">No scenarios yet</p>
          <p className="mt-1 text-sm text-[#666]">
            Create your first test scenario to get started.
          </p>
          <div className="mt-4 inline-block">
            <Button asChild>
              <Link href="/scenarios/new">
                <Plus className="h-4 w-4" />
                Create Scenario
              </Link>
            </Button>
          </div>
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
