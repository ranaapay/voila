"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { AgentForm } from "@/components/agents/agent-form";
import { AgentVersionsTab } from "@/components/agents/agent-versions-tab";
import { AgentScenariosTab } from "@/components/agents/agent-scenarios-tab";
import { AgentRunsTab } from "@/components/agents/agent-runs-tab";
import { Settings, History, FileText, FlaskConical } from "lucide-react";

interface Agent {
  id: string;
  name: string;
  description: string | null;
  systemPrompt: string;
  model: string;
  temperature: number | null;
  passThreshold: number | null;
}

interface AgentVersion {
  id: string;
  version: number;
  name: string;
  description: string | null;
  systemPrompt: string;
  model: string;
  temperature: number | null;
  passThreshold: number | null;
  changeNote: string | null;
  createdAt: Date | null;
}

interface Scenario {
  id: string;
  name: string;
  description: string | null;
  goal: string;
  maxTurns: number;
  tags: string[] | null;
}

interface Run {
  id: string;
  name: string;
  status: string;
  totalConversations: number;
  completedConversations: number;
  aggregateScore: number | null;
  createdAt: Date | null;
}

interface AgentDetailHubProps {
  agent: Agent;
  versions: AgentVersion[];
  scenarios: Scenario[];
  runs: Run[];
  defaultTab: string;
  updateAction: (formData: FormData) => void;
}

const TABS = ["config", "versions", "scenarios", "runs"] as const;

export function AgentDetailHub({
  agent,
  versions,
  scenarios,
  runs,
  defaultTab,
  updateAction,
}: AgentDetailHubProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const currentTab = TABS.includes(defaultTab as typeof TABS[number])
    ? defaultTab
    : "config";

  function onTabChange(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", value);
    router.push(`?${params.toString()}`, { scroll: false });
  }

  return (
    <Tabs value={currentTab} onValueChange={onTabChange}>
      <TabsList variant="line">
        <TabsTrigger value="config">
          <Settings className="h-3.5 w-3.5" />
          Config
        </TabsTrigger>
        <TabsTrigger value="versions">
          <History className="h-3.5 w-3.5" />
          Versions
          {versions.length > 0 && (
            <span className="ml-1 text-[10px] text-[#666]">({versions.length})</span>
          )}
        </TabsTrigger>
        <TabsTrigger value="scenarios">
          <FileText className="h-3.5 w-3.5" />
          Scenarios
          {scenarios.length > 0 && (
            <span className="ml-1 text-[10px] text-[#666]">({scenarios.length})</span>
          )}
        </TabsTrigger>
        <TabsTrigger value="runs">
          <FlaskConical className="h-3.5 w-3.5" />
          Runs
          {runs.length > 0 && (
            <span className="ml-1 text-[10px] text-[#666]">({runs.length})</span>
          )}
        </TabsTrigger>
      </TabsList>

      <TabsContent value="config" className="mt-4">
        <div className="max-w-2xl">
          <AgentForm
            action={updateAction}
            defaultValues={agent}
            submitLabel="Update Agent"
          />
        </div>
      </TabsContent>

      <TabsContent value="versions" className="mt-4">
        <AgentVersionsTab versions={versions} />
      </TabsContent>

      <TabsContent value="scenarios" className="mt-4">
        <AgentScenariosTab agentId={agent.id} scenarios={scenarios} />
      </TabsContent>

      <TabsContent value="runs" className="mt-4">
        <AgentRunsTab agentId={agent.id} runs={runs} />
      </TabsContent>
    </Tabs>
  );
}
