import { notFound } from "next/navigation";
import { ScenarioForm } from "@/components/scenarios/scenario-form";
import { getAgent } from "@/app/(dashboard)/agents/actions";
import { getScenario, updateScenario, deleteScenario } from "@/app/(dashboard)/scenarios/actions";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { DeleteScenarioButton } from "./delete-button";

export default async function AgentScenarioDetailPage({
  params,
}: {
  params: Promise<{ agentId: string; scenarioId: string }>;
}) {
  const { agentId, scenarioId } = await params;
  const [agent, scenario] = await Promise.all([
    getAgent(agentId),
    getScenario(scenarioId),
  ]);

  if (!agent || !scenario) {
    notFound();
  }

  const updateAction = updateScenario.bind(null, scenarioId);
  const deleteAction = deleteScenario.bind(null, scenarioId);

  return (
    <div className="max-w-2xl">
      <Link
        href={`/agents/${agentId}?tab=scenarios`}
        className="inline-flex items-center gap-1.5 text-sm text-[#666] hover:text-[#999] mb-4"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to {agent.name}
      </Link>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-light tracking-tight text-[#E0E0E0]">{scenario.name}</h1>
          <p className="mt-2 mb-6 text-[#666]">
            Edit scenario configuration.
          </p>
        </div>
        <DeleteScenarioButton deleteAction={deleteAction} />
      </div>
      <ScenarioForm
        action={updateAction}
        defaultValues={scenario}
        submitLabel="Update Scenario"
      />
    </div>
  );
}
