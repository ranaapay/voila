import { AgentCard } from "@/components/agents/agent-card";
import { Button } from "@/components/ui/button";
import { getAgents } from "./actions";
import { Plus } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function AgentsPage() {
  const agents = await getAgents();

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-light tracking-tight text-[#E0E0E0]">Agents</h1>
          <p className="mt-2 text-[#666]">
            Manage your voice AI agents and their configurations.
          </p>
        </div>
        <Button asChild>
          <Link href="/agents/new">
            <Plus className="h-4 w-4" />
            New Agent
          </Link>
        </Button>
      </div>

      {agents.length === 0 ? (
        <div className="mt-12 glass-bezel text-center py-12">
          <p className="text-[15px] font-medium text-[#A0A0A0]">No agents yet</p>
          <p className="mt-1 text-sm text-[#666]">
            Create your first voice AI agent to get started.
          </p>
          <div className="mt-4 inline-block">
            <Button asChild>
              <Link href="/agents/new">
                <Plus className="h-4 w-4" />
                Create Agent
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {agents.map((agent) => (
            <AgentCard key={agent.id} agent={agent} />
          ))}
        </div>
      )}
    </div>
  );
}
