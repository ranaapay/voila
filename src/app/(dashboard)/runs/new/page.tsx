import { CreateRunForm } from "@/components/runs/create-run-form";
import { getAgents, getScenariosForAgent } from "../../agents/actions";
import { createTestRun } from "../actions";

export const dynamic = "force-dynamic";

export default async function NewRunPage({
  searchParams,
}: {
  searchParams: Promise<{ agentId?: string }>;
}) {
  const { agentId: preselectedAgentId } = await searchParams;
  const agents = await getAgents();

  // If an agent is pre-selected, fetch that agent's scenarios for initial render
  const initialScenarios = preselectedAgentId
    ? await getScenariosForAgent(preselectedAgentId)
    : [];

  return (
    <div className="max-w-2xl">
      <h1 className="text-3xl font-light tracking-tight text-[#E0E0E0]">
        Create Test Run
      </h1>
      <p className="mt-2 mb-6 text-[#666]">
        Test your agent with different scenarios and personas.
      </p>

      <div className="glass-bezel">
        <CreateRunForm
          agents={agents}
          preselectedAgentId={preselectedAgentId}
          initialScenarios={initialScenarios}
          createAction={createTestRun}
        />
      </div>
    </div>
  );
}
