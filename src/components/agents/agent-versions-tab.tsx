"use client";

import { useState } from "react";
import { History, ChevronDown, ChevronRight } from "lucide-react";
import { RackModule, RackModuleHeader, RackModuleBody, InfoRow } from "@/components/hardware/rack-module";
import { LedIndicator } from "@/components/hardware/led-indicator";
import { LcdStrip } from "@/components/hardware/lcd-strip";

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

interface AgentVersionsTabProps {
  versions: AgentVersion[];
}

export function AgentVersionsTab({ versions }: AgentVersionsTabProps) {
  const [expanded, setExpanded] = useState<string | null>(null);

  if (versions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-[#555]">
        <History className="h-10 w-10 mb-3" />
        <p className="text-sm">No version history yet.</p>
        <p className="text-xs text-[#444] mt-1">Versions are created when you update the agent config.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {versions.map((version, index) => {
        const isExpanded = expanded === version.id;
        const isLatest = index === 0;
        const prevVersion = index < versions.length - 1 ? versions[index + 1] : null;

        return (
          <RackModule key={version.id}>
            <RackModuleHeader
              className="cursor-pointer"
              onClick={() => setExpanded(isExpanded ? null : version.id)}
            >
              <div className="flex items-center gap-3">
                {isExpanded ? (
                  <ChevronDown className="h-4 w-4 text-[#555]" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-[#555]" />
                )}
                <LcdStrip
                  label="VER"
                  value={`v${version.version}`}
                />
                <span className="text-[13px] text-[#999]">
                  {version.createdAt
                    ? new Date(version.createdAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "Unknown date"}
                </span>
              </div>
              <LedIndicator status={isLatest ? "active" : "inactive"} label={isLatest ? "LATEST" : ""} />
            </RackModuleHeader>
            {isExpanded && (
              <RackModuleBody>
                {version.changeNote && (
                  <p className="text-xs text-[#888] italic mb-2">{version.changeNote}</p>
                )}
                <InfoRow label="Model" value={<DiffValue current={version.model} previous={prevVersion?.model} />} />
                <InfoRow
                  label="Temperature"
                  value={<DiffValue current={String(version.temperature ?? 0.7)} previous={prevVersion ? String(prevVersion.temperature ?? 0.7) : undefined} />}
                />
                <InfoRow
                  label="Pass Threshold"
                  value={<DiffValue current={String(version.passThreshold ?? 6.0)} previous={prevVersion ? String(prevVersion.passThreshold ?? 6.0) : undefined} />}
                />
                <div className="mt-3 pt-3 border-t border-[rgba(255,255,255,0.06)]">
                  <p className="text-[11px] text-[#666] mb-1">System Prompt</p>
                  <pre className="text-[12px] text-[#aaa] whitespace-pre-wrap font-mono bg-[rgba(0,0,0,0.2)] rounded p-3 max-h-48 overflow-y-auto">
                    {version.systemPrompt}
                  </pre>
                </div>
              </RackModuleBody>
            )}
          </RackModule>
        );
      })}
    </div>
  );
}

function DiffValue({ current, previous }: { current: string; previous?: string | null }) {
  if (!previous || previous === current) {
    return <span className="text-[13px] font-medium text-[#ccc]">{current}</span>;
  }
  return (
    <span className="text-[13px] font-medium">
      <span className="text-[#666] line-through mr-2">{previous}</span>
      <span className="text-[#4ade80]">{current}</span>
    </span>
  );
}
