import { cn } from "@/lib/utils";
import { SectionHeading } from "@/components/hardware/section-heading";
import { LedIndicator } from "@/components/hardware/led-indicator";
import type { SessionTelemetry } from "@/db/schema/voice-telemetry";
import type { AudioFeatures } from "@/lib/audio/features";
import type { LedStatus } from "@/lib/utils";

interface AnalysisPanelProps {
  sessionTelemetry?: SessionTelemetry | null;
  audioFeatures?: AudioFeatures | null;
}

function latencyColor(ms: number) {
  if (ms < 1000) return "text-green-500";
  if (ms < 2000) return "text-yellow-500";
  return "text-red-500";
}

function getInterruptionSeverity(rate: number): {
  label: string;
  ledStatus: LedStatus;
} {
  if (rate <= 0.1) return { label: "Low", ledStatus: "completed" };
  if (rate <= 0.3) return { label: "Medium", ledStatus: "active" };
  return { label: "High", ledStatus: "failed" };
}

interface Metric {
  label: string;
  value: string | null;
  colorClass?: string;
}

function MetricGrid({ label, metrics }: { label: string; metrics: Metric[] }) {
  return (
    <div className="space-y-2">
      <span className="text-[11px] font-bold uppercase tracking-wider text-[#666] border-l-2 border-[#6da39e]/40 pl-2">
        {label}
      </span>
      <div className="grid grid-cols-2 gap-1.5">
        {metrics.map((m) => (
          <div key={m.label} className="lcd-strip">
            <span className="lcd-strip-label">{m.label}</span>
            <span className={cn("font-semibold tabular-nums", m.colorClass)}>
              {m.value ?? "\u2014"}
            </span>
          </div>
        ))}
      </div>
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

  // TIMING
  const timingMetrics: Metric[] = [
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
  ];

  // SPEECH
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

  const speechMetrics: Metric[] = [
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
  ];

  // QUALITY
  const qualityMetrics: Metric[] = [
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
  ];

  // INTERRUPTIONS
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
  const severity = getInterruptionSeverity(interruptionRate);

  const interruptionMetrics: Metric[] = [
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
  ];

  // VOICE QUALITY (Prosody Metrics)
  const voiceQualityMetrics: Metric[] = [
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

  const hasVoiceQuality = voiceQualityMetrics.some((m) => m.value !== null);

  return (
    <div className="glass-bezel space-y-4">
      <div className="flex items-center justify-between">
        <SectionHeading className="!mb-0">Analysis</SectionHeading>
        {interruptionTotal > 0 && (
          <LedIndicator status={severity.ledStatus} label={`${severity.label} interruptions`} />
        )}
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <MetricGrid label="Timing" metrics={timingMetrics} />
        <MetricGrid label="Speech" metrics={speechMetrics} />
        <MetricGrid label="Quality" metrics={qualityMetrics} />
        <MetricGrid label="Interruptions" metrics={interruptionMetrics} />
        {hasVoiceQuality && (
          <MetricGrid label="Voice Quality" metrics={voiceQualityMetrics} />
        )}
      </div>
    </div>
  );
}
