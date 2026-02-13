import { AgentForm } from "@/components/agents/agent-form";
import { createAgent } from "../actions";

export default function NewAgentPage() {
  return (
    <div className="max-w-2xl">
      <h1 className="text-3xl font-light tracking-tight text-[#E0E0E0]">Create Agent</h1>
      <p className="mt-2 mb-6 text-[#666]">
        Configure a new voice AI agent for testing.
      </p>
      <AgentForm action={createAgent} submitLabel="Create Agent" />
    </div>
  );
}
