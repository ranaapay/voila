import { notFound } from "next/navigation";
import { AgentDetailHub } from "@/components/agents/agent-detail-hub";
import { getAgent, updateAgent, deleteAgent, getAgentVersions, getScenariosForAgent, getRunsForAgent } from "../actions";
import { DeleteAgentButton } from "./delete-button";
import { LcdStrip } from "@/components/hardware/lcd-strip";

export default async function AgentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ agentId: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { agentId } = await params;
  const { tab } = await searchParams;
  const agent = await getAgent(agentId);

  if (!agent) {
    notFound();
  }

  const [versions, scenarios, runs] = await Promise.all([
    getAgentVersions(agentId),
    getScenariosForAgent(agentId),
    getRunsForAgent(agentId),
  ]);

  const deleteAction = deleteAgent.bind(null, agentId);
  const updateAction = updateAgent.bind(null, agentId);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-light tracking-tight text-[#E0E0E0]">
            {agent.name}
          </h1>
          <div className="flex items-center gap-3 mt-2">
            <span className="lcd-badge text-[10px]">{agent.model}</span>
            <LcdStrip label="VER" value={`v${versions.length}`} />
          </div>
        </div>
        <DeleteAgentButton deleteAction={deleteAction} />
      </div>

      <AgentDetailHub
        agent={agent}
        versions={versions}
        scenarios={scenarios}
        runs={runs}
        defaultTab={tab || "config"}
        updateAction={updateAction}
      />
    </div>
  );
}
