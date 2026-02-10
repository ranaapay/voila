import { ScenarioForm } from "@/components/scenarios/scenario-form";
import { createScenario } from "../actions";

export default function NewScenarioPage() {
  return (
    <div className="max-w-2xl">
      <h1 className="text-3xl font-bold tracking-tight">Create Scenario</h1>
      <p className="mt-2 mb-6 text-muted-foreground">
        Define a test scenario with a caller persona and goal.
      </p>
      <ScenarioForm action={createScenario} submitLabel="Create Scenario" />
    </div>
  );
}
