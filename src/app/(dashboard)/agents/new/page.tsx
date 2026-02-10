import { AgentForm } from "@/components/agents/agent-form";
import { createAgent } from "../actions";

export default function NewAgentPage() {
  return (
    <div className="max-w-2xl">
      <h1 className="text-3xl font-bold tracking-tight">Create Agent</h1>
      <p className="mt-2 mb-6 text-muted-foreground">
        Configure a new voice AI agent for testing.
      </p>
      <AgentForm action={createAgent} submitLabel="Create Agent" />
    </div>
  );
}
