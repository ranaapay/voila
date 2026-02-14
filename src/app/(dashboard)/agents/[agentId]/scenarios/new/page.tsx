import { notFound } from "next/navigation";
import { ScenarioForm } from "@/components/scenarios/scenario-form";
import { getAgent } from "@/app/(dashboard)/agents/actions";
import { createScenario } from "@/app/(dashboard)/scenarios/actions";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default async function NewAgentScenarioPage({
  params,
}: {
  params: Promise<{ agentId: string }>;
}) {
  const { agentId } = await params;
  const agent = await getAgent(agentId);

  if (!agent) {
    notFound();
  }

  return (
    <div className="max-w-2xl">
      <Link
        href={`/agents/${agentId}?tab=scenarios`}
        className="inline-flex items-center gap-1.5 text-sm text-[#666] hover:text-[#999] mb-4"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to {agent.name}
      </Link>
      <h1 className="text-3xl font-light tracking-tight text-[#E0E0E0]">New Scenario</h1>
      <p className="mt-2 mb-6 text-[#666]">
        Create a test scenario for {agent.name}.
      </p>
      <ScenarioForm
        action={createScenario}
        agentId={agentId}
      />
    </div>
  );
}
