import Link from "next/link";
import { Bot } from "lucide-react";
import { RackModule, RackModuleHeader, RackModuleBody, InfoRow } from "@/components/hardware/rack-module";
import { LedIndicator } from "@/components/hardware/led-indicator";

interface AgentCardProps {
  agent: {
    id: string;
    name: string;
    description: string | null;
    model: string;
    temperature: number | null;
  };
}

export function AgentCard({ agent }: AgentCardProps) {
  return (
    <Link href={`/agents/${agent.id}`}>
      <RackModule className="cursor-pointer">
        <RackModuleHeader>
          <div className="flex items-center gap-3">
            <Bot className="h-5 w-5 text-[#555]" />
            <span className="text-[15px] font-semibold text-[#E0E0E0] tracking-[0.2px]">
              {agent.name}
            </span>
          </div>
          <LedIndicator status="active" />
        </RackModuleHeader>
        <RackModuleBody>
          {agent.description && (
            <p className="text-[11px] text-[#666] line-clamp-1 mb-1">{agent.description}</p>
          )}
          <InfoRow label="Model" value={agent.model} />
          <InfoRow label="Temperature" value={String(agent.temperature ?? 0.7)} />
        </RackModuleBody>
      </RackModule>
    </Link>
  );
}
