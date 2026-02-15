import { cn } from "@/lib/utils";
import { SectionHeading } from "@/components/hardware/section-heading";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { SessionTelemetry } from "@/db/schema/voice-telemetry";
import type { AudioFeatures } from "@/lib/audio/features";

interface AnalysisPanelProps {
  sessionTelemetry?: SessionTelemetry | null;
  audioFeatures?: AudioFeatures | null;
}

function latencyColor(ms: number) {
  if (ms < 1000) return "text-green-500";
  if (ms < 2000) return "text-yellow-500";
  return "text-red-500";
}

interface MetricRow {
  label: string;
  value: string | null;
  value2?: string | null;
  colorClass?: string;
  colorClass2?: string;
}

interface MetricSection {
  section: string;
  rows: MetricRow[];
}

// Shared styles
const headClass =
  "text-[10px] font-bold uppercase tracking-wider text-[#555] h-7 bg-black/20 border-b border-white/5";
const cellClass = "py-1.5 px-3 border-b border-white/[0.03]";
const labelCellClass = "text-[11px] text-[#777] uppercase tracking-wide font-medium";
const valueCellClass = "text-right font-semibold tabular-nums text-[13px] text-[#D4D4D8] font-mono";
const sectionTitleClass =
  "text-[11px] font-bold uppercase tracking-wider text-[#6da39e] border-l-2 border-[#6da39e]/40 pl-2 mb-2";

function SectionTable({ section, twoColumn }: { section: MetricSection; twoColumn?: boolean }) {
  if (twoColumn) {
    return (
      <div>
        <div className={sectionTitleClass}>{section.section}</div>
        <Table className="w-full">
          <TableHeader>
            <TableRow className="border-b border-white/5 hover:bg-transparent">
              <TableHead className={cn(headClass, "text-left")}>Metric</TableHead>
              <TableHead className={cn(headClass, "text-right")}>Caller</TableHead>
              <TableHead className={cn(headClass, "text-right")}>Agent</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {section.rows.map((row) => (
              <TableRow
                key={row.label}
                className="border-0 hover:bg-white/[0.02] transition-colors"
              >
                <TableCell className={cn(cellClass, labelCellClass)}>
                  {row.label}
                </TableCell>
                <TableCell className={cn(cellClass, valueCellClass, row.colorClass)}>
                  {row.value ?? "\u2014"}
                </TableCell>
                <TableCell className={cn(cellClass, valueCellClass, row.colorClass2)}>
                  {row.value2 ?? "\u2014"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  }

  return (
    <div>
      <div className={sectionTitleClass}>{section.section}</div>
      <Table className="w-full">
        <TableHeader>
          <TableRow className="border-b border-white/5 hover:bg-transparent">
            <TableHead className={cn(headClass, "text-left")}>Metric</TableHead>
            <TableHead className={cn(headClass, "text-right")}>Value</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {section.rows.map((row) => (
            <TableRow
              key={row.label}
              className="border-0 hover:bg-white/[0.02] transition-colors"
            >
              <TableCell className={cn(cellClass, labelCellClass)}>
                {row.label}
              </TableCell>
              <TableCell className={cn(cellClass, valueCellClass, row.colorClass)}>
                {row.value ?? "\u2014"}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export function AnalysisPanel({
  sessionTelemetry,
  audioFeatures,
}: AnalysisPanelProps) {
  if (!sessionTelemetry && !audioFeatures) return null;

  const st = sessionTelemetry;
  const af = audioFeatures;

  const hasPerSpeakerMetrics = st && (
    st.callerAvgResponseMs !== undefined ||
    st.agentAvgResponseMs !== undefined
  );

  if (hasPerSpeakerMetrics && st) {
    // === PER-SPEAKER VIEW (CALLER VS AGENT) ===

    const sections: MetricSection[] = [
      {
        section: "Timing",
        rows: [
          {
            label: "Avg Response",
            value: st.callerAvgResponseMs ? `${st.callerAvgResponseMs}ms` : null,
            value2: st.agentAvgResponseMs ? `${st.agentAvgResponseMs}ms` : null,
            colorClass: st.callerAvgResponseMs ? latencyColor(st.callerAvgResponseMs) : undefined,
            colorClass2: st.agentAvgResponseMs ? latencyColor(st.agentAvgResponseMs) : undefined,
          },
          {
            label: "p50 Response",
            value: st.callerP50ResponseMs ? `${st.callerP50ResponseMs}ms` : null,
            value2: st.agentP50ResponseMs ? `${st.agentP50ResponseMs}ms` : null,
            colorClass: st.callerP50ResponseMs ? latencyColor(st.callerP50ResponseMs) : undefined,
            colorClass2: st.agentP50ResponseMs ? latencyColor(st.agentP50ResponseMs) : undefined,
          },
          {
            label: "p95 Response",
            value: st.callerP95ResponseMs ? `${st.callerP95ResponseMs}ms` : null,
            value2: st.agentP95ResponseMs ? `${st.agentP95ResponseMs}ms` : null,
            colorClass: st.callerP95ResponseMs ? latencyColor(st.callerP95ResponseMs) : undefined,
            colorClass2: st.agentP95ResponseMs ? latencyColor(st.agentP95ResponseMs) : undefined,
          },
          {
            label: "STT Latency",
            value: st.callerAvgSttMs ? `${st.callerAvgSttMs}ms` : null,
            value2: st.agentAvgSttMs ? `${st.agentAvgSttMs}ms` : null,
          },
          {
            label: "LLM Latency",
            value: st.callerAvgLlmMs ? `${st.callerAvgLlmMs}ms` : null,
            value2: st.agentAvgLlmMs ? `${st.agentAvgLlmMs}ms` : null,
            colorClass: st.callerAvgLlmMs ? latencyColor(st.callerAvgLlmMs) : undefined,
            colorClass2: st.agentAvgLlmMs ? latencyColor(st.agentAvgLlmMs) : undefined,
          },
          {
            label: "TTS Latency",
            value: st.callerAvgTtsMs ? `${st.callerAvgTtsMs}ms` : null,
            value2: st.agentAvgTtsMs ? `${st.agentAvgTtsMs}ms` : null,
            colorClass: st.callerAvgTtsMs ? latencyColor(st.callerAvgTtsMs) : undefined,
            colorClass2: st.agentAvgTtsMs ? latencyColor(st.agentAvgTtsMs) : undefined,
          },
        ],
      },
      {
        section: "Speech",
        rows: [
          {
            label: "Turn Count",
            value: String(st.callerTurns),
            value2: String(st.agentTurns),
          },
          {
            label: "Avg Turn Duration",
            value: st.callerAvgTurnDurationMs ? `${st.callerAvgTurnDurationMs}ms` : null,
            value2: st.agentAvgTurnDurationMs ? `${st.agentAvgTurnDurationMs}ms` : null,
          },
          {
            label: "Total Speech",
            value: st.callerSpeechMs ? `${(st.callerSpeechMs / 1000).toFixed(1)}s` : null,
            value2: st.agentSpeechMs ? `${(st.agentSpeechMs / 1000).toFixed(1)}s` : null,
          },
          {
            label: "Speaking Rate",
            value: st.callerSpeakingRate ? `${st.callerSpeakingRate} WPM` : null,
            value2: st.agentSpeakingRate ? `${st.agentSpeakingRate} WPM` : null,
          },
        ],
      },
      {
        section: "Quality",
        rows: [
          {
            label: "Avg Confidence",
            value: st.callerAvgConfidence ? `${(st.callerAvgConfidence * 100).toFixed(1)}%` : null,
            value2: st.agentAvgConfidence ? `${(st.agentAvgConfidence * 100).toFixed(1)}%` : null,
          },
          {
            label: "Low Conf Ratio",
            value: st.callerLowConfidenceWordRatio ? `${(st.callerLowConfidenceWordRatio * 100).toFixed(1)}%` : null,
            value2: st.agentLowConfidenceWordRatio ? `${(st.agentLowConfidenceWordRatio * 100).toFixed(1)}%` : null,
          },
        ],
      },
      {
        section: "Interruptions",
        rows: [
          {
            label: "Times Cut Off",
            value: st.callerInterruptedCount !== undefined ? String(st.callerInterruptedCount) : "0",
            value2: st.agentInterruptedCount !== undefined ? String(st.agentInterruptedCount) : "0",
          },
          {
            label: "Caused Interruptions",
            value: st.callerInterruptionCount !== undefined ? String(st.callerInterruptionCount) : "0",
            value2: st.agentInterruptionCount !== undefined ? String(st.agentInterruptionCount) : "0",
          },
          {
            label: "Overlap Duration",
            value: st.callerInitiatedOverlapMs !== undefined ? `${st.callerInitiatedOverlapMs}ms` : "0ms",
            value2: st.agentInitiatedOverlapMs !== undefined ? `${st.agentInitiatedOverlapMs}ms` : "0ms",
          },
          {
            label: "Overlap Count",
            value: st.callerInitiatedOverlapCount !== undefined ? String(st.callerInitiatedOverlapCount) : "0",
            value2: st.agentInitiatedOverlapCount !== undefined ? String(st.agentInitiatedOverlapCount) : "0",
          },
        ],
      },
    ];

    // Voice Quality section (conditional)
    const voiceQualityRows: MetricRow[] = [
      {
        label: "Avg Pause",
        value: st.callerAvgPauseDurationMs !== undefined ? `${st.callerAvgPauseDurationMs}ms` : null,
        value2: st.agentAvgPauseDurationMs !== undefined ? `${st.agentAvgPauseDurationMs}ms` : null,
      },
      {
        label: "Pause Frequency",
        value: st.callerPauseFrequency !== undefined ? `${st.callerPauseFrequency}/min` : null,
        value2: st.agentPauseFrequency !== undefined ? `${st.agentPauseFrequency}/min` : null,
      },
      {
        label: "Long Pauses (>2s)",
        value: st.callerLongPauseCount !== undefined ? String(st.callerLongPauseCount) : null,
        value2: st.agentLongPauseCount !== undefined ? String(st.agentLongPauseCount) : null,
      },
    ];

    if (voiceQualityRows.some((m) => m.value !== null || m.value2 !== null)) {
      sections.push({ section: "Voice Quality", rows: voiceQualityRows });
    }

    return (
      <div className="glass-bezel space-y-4">
        <SectionHeading>Analysis - Caller vs Agent</SectionHeading>
        <div className="grid gap-6 md:grid-cols-2">
          {sections.map((s) => (
            <SectionTable key={s.section} section={s} twoColumn />
          ))}
        </div>
      </div>
    );
  }

  // === FALLBACK: AGGREGATED VIEW ===

  const avgTurnDuration = st
    ? st.totalTurns > 0
      ? Math.round(st.totalSpeechMs / st.totalTurns)
      : 0
    : af?.avgTurnDurationMs ?? null;

  const silenceRatio = st
    ? st.totalDurationMs > 0
      ? ((st.totalSilenceMs / st.totalDurationMs) * 100).toFixed(1)
      : "0.0"
    : af
      ? (af.silenceRatio * 100).toFixed(1)
      : null;

  const interruptionTotal = st
    ? st.interruptionCount
    : af
      ? af.totalInterruptions
      : 0;
  const interruptionRate = st
    ? st.totalTurns > 0
      ? st.overlapCount / st.totalTurns
      : 0
    : af?.interruptionRate ?? 0;
  const sections: MetricSection[] = [
    {
      section: "Timing",
      rows: [
        {
          label: "Avg Response",
          value: st
            ? `${Math.round(st.avgResponseMs)}ms`
            : af
              ? `${Math.round(af.avgResponseLatencyMs)}ms`
              : null,
          colorClass: latencyColor(st?.avgResponseMs ?? af?.avgResponseLatencyMs ?? 0),
        },
        {
          label: "P50 Response",
          value: st ? `${Math.round(st.p50ResponseMs)}ms` : null,
          colorClass: st ? latencyColor(st.p50ResponseMs) : undefined,
        },
        {
          label: "P95 Response",
          value: st ? `${Math.round(st.p95ResponseMs)}ms` : null,
          colorClass: st ? latencyColor(st.p95ResponseMs) : undefined,
        },
        {
          label: "Max Response",
          value: st ? `${Math.round(st.maxResponseMs)}ms` : null,
          colorClass: st ? latencyColor(st.maxResponseMs) : undefined,
        },
      ],
    },
    {
      section: "Speech",
      rows: [
        {
          label: "Speech Rate",
          value: af ? `${af.avgSpeechRate} WPM` : null,
        },
        {
          label: "Avg Turn Duration",
          value: avgTurnDuration !== null ? `${avgTurnDuration}ms` : null,
        },
        {
          label: "Silence Ratio",
          value: silenceRatio !== null ? `${silenceRatio}%` : null,
        },
        {
          label: "Turn Count",
          value: st ? String(st.totalTurns) : af ? String(af.turnCount) : null,
        },
      ],
    },
    {
      section: "Quality",
      rows: [
        {
          label: "Avg Confidence",
          value: st
            ? `${(st.avgTranscriptConfidence * 100).toFixed(1)}%`
            : af
              ? `${(af.averageConfidence * 100).toFixed(1)}%`
              : null,
        },
        {
          label: "Agent Confidence",
          value: af ? `${(af.agentConfidence * 100).toFixed(1)}%` : null,
        },
        {
          label: "Caller Confidence",
          value: af ? `${(af.callerConfidence * 100).toFixed(1)}%` : null,
        },
        {
          label: "Low Confidence",
          value: af ? `${(af.lowConfidenceWordRatio * 100).toFixed(1)}%` : null,
        },
      ],
    },
    {
      section: "Interruptions",
      rows: [
        {
          label: "Total",
          value: String(interruptionTotal),
        },
        {
          label: "Agent Cut Off",
          value: af ? String(af.agentInterruptedCount) : null,
        },
        {
          label: "Overlap",
          value: st
            ? `${Math.round(st.totalOverlapMs)}ms`
            : af
              ? `${af.overlapDurationMs}ms`
              : null,
        },
        {
          label: "Rate",
          value: `${(interruptionRate * 100).toFixed(0)}%`,
        },
      ],
    },
  ];

  // Voice Quality (conditional)
  const voiceQualityRows: MetricRow[] = [
    {
      label: "Caller Speaking Rate",
      value: st?.callerSpeakingRate ? `${st.callerSpeakingRate} WPM` : null,
    },
    {
      label: "Agent Speaking Rate",
      value: st?.agentSpeakingRate ? `${st.agentSpeakingRate} WPM` : null,
    },
    {
      label: "Avg Pause",
      value: st?.avgPauseDurationMs ? `${st.avgPauseDurationMs}ms` : null,
    },
    {
      label: "Pause Frequency",
      value: st?.pauseFrequency ? `${st.pauseFrequency}/min` : null,
    },
  ];

  if (voiceQualityRows.some((m) => m.value !== null)) {
    sections.push({ section: "Voice Quality", rows: voiceQualityRows });
  }

  return (
    <div className="glass-bezel space-y-4">
      <div className="flex items-center justify-between">
        <SectionHeading className="!mb-0">Analysis</SectionHeading>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        {sections.map((s) => (
          <SectionTable key={s.section} section={s} />
        ))}
      </div>
    </div>
  );
}
