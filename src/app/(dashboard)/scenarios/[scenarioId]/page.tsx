import { notFound } from "next/navigation";
import { ScenarioForm } from "@/components/scenarios/scenario-form";
import { getScenario, updateScenario, deleteScenario } from "../actions";
import { DeleteScenarioButton } from "./delete-button";

export default async function ScenarioDetailPage({
  params,
}: {
  params: Promise<{ scenarioId: string }>;
}) {
  const { scenarioId } = await params;
  const scenario = await getScenario(scenarioId);

  if (!scenario) {
    notFound();
  }

  const updateAction = updateScenario.bind(null, scenarioId);
  const deleteAction = deleteScenario.bind(null, scenarioId);

  return (
    <div className="max-w-2xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-light tracking-tight text-[#E0E0E0]">
            {scenario.name}
          </h1>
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
