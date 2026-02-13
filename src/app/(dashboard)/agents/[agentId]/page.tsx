import { notFound } from "next/navigation";
import { AgentForm } from "@/components/agents/agent-form";
import { getAgent, updateAgent, deleteAgent } from "../actions";
import { DeleteAgentButton } from "./delete-button";

export default async function AgentDetailPage({
  params,
}: {
  params: Promise<{ agentId: string }>;
}) {
  const { agentId } = await params;
  const agent = await getAgent(agentId);

  if (!agent) {
    notFound();
  }

  const updateAction = updateAgent.bind(null, agentId);
  const deleteAction = deleteAgent.bind(null, agentId);

  return (
    <div className="max-w-2xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-light tracking-tight text-[#E0E0E0]">{agent.name}</h1>
          <p className="mt-2 mb-6 text-[#666]">
            Edit agent configuration.
          </p>
        </div>
        <DeleteAgentButton deleteAction={deleteAction} />
      </div>
      <AgentForm
        action={updateAction}
        defaultValues={agent}
        submitLabel="Update Agent"
      />
    </div>
  );
}
