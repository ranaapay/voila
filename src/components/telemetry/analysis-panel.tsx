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
  value2?: string | null;  // For two-column display (Caller vs Agent)
  colorClass?: string;
  colorClass2?: string;    // Color for value2
}

function MetricGrid({ label, metrics, twoColumn }: { label: string; metrics: Metric[]; twoColumn?: boolean }) {
  if (twoColumn) {
    // Two-column display: Caller vs Agent
    return (
      <div className="space-y-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#666] border-l-2 border-[#6da39e]/40 pl-2">
          {label}
        </span>
        <div className="space-y-1">
          {metrics.map((m, idx) => {
            if (idx === 0) {
              // Header row
              return (
                <div key={m.label} className="grid grid-cols-3 gap-1.5 text-[10px] font-bold uppercase text-[#555] pb-1">
                  <div className="col-span-1">{m.label}</div>
                  <div className="col-span-1 text-center">{m.value}</div>
                  <div className="col-span-1 text-center">{m.value2}</div>
                </div>
              );
            }
            // Data rows
            return (
              <div key={m.label} className="grid grid-cols-3 gap-1.5">
                <div className="col-span-1 lcd-strip">
                  <span className="lcd-strip-label text-[9px]">{m.label}</span>
                </div>
                <div className="col-span-1 lcd-strip justify-center">
                  <span className={cn("font-semibold tabular-nums text-xs", m.colorClass)}>
                    {m.value ?? "\u2014"}
                  </span>
                </div>
                <div className="col-span-1 lcd-strip justify-center">
                  <span className={cn("font-semibold tabular-nums text-xs", m.colorClass2)}>
                    {m.value2 ?? "\u2014"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Original single-column display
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

  // If we have per-speaker metrics from sessionTelemetry, show split view
  const hasPerSpeakerMetrics = st && (
    st.callerAvgResponseMs !== undefined ||
    st.agentAvgResponseMs !== undefined
  );

  if (hasPerSpeakerMetrics && st) {
    // === PER-SPEAKER VIEW (CALLER VS AGENT) ===

    const interruptionTotal = st.interruptionCount || 0;
    const interruptionRate = st.totalTurns > 0 ? st.overlapCount / st.totalTurns : 0;
    const severity = getInterruptionSeverity(interruptionRate);

    // TIMING - CALLER VS AGENT
    const timingMetrics: Metric[] = [
      { label: "Metric", value: "Caller", value2: "Agent" },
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
        value: "\u2014",
        value2: st.agentAvgLlmMs ? `${st.agentAvgLlmMs}ms` : null,
      },
      {
        label: "TTS Latency",
        value: "\u2014",
        value2: st.agentAvgTtsMs ? `${st.agentAvgTtsMs}ms` : null,
      },
    ];

    // SPEECH - CALLER VS AGENT
    const speechMetrics: Metric[] = [
      { label: "Metric", value: "Caller", value2: "Agent" },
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
    ];

    // QUALITY - CALLER VS AGENT
    const qualityMetrics: Metric[] = [
      { label: "Metric", value: "Caller", value2: "Agent" },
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
    ];

    // INTERRUPTIONS - CALLER VS AGENT
    const interruptionMetrics: Metric[] = [
      { label: "Metric", value: "Caller", value2: "Agent" },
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
    ];

    // VOICE QUALITY - CALLER VS AGENT
    const voiceQualityMetrics: Metric[] = [
      { label: "Metric", value: "Caller", value2: "Agent" },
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

    const hasVoiceQuality = voiceQualityMetrics.slice(1).some((m) => m.value !== null || m.value2 !== null);

    return (
      <div className="glass-bezel space-y-4">
        <div className="flex items-center justify-between">
          <SectionHeading className="!mb-0">Analysis - Caller vs Agent</SectionHeading>
          {interruptionTotal > 0 && (
            <LedIndicator status={severity.ledStatus} label={`${severity.label} interruptions`} />
          )}
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          <MetricGrid label="Timing" metrics={timingMetrics} twoColumn />
          <MetricGrid label="Speech" metrics={speechMetrics} twoColumn />
          <MetricGrid label="Quality" metrics={qualityMetrics} twoColumn />
          <MetricGrid label="Interruptions" metrics={interruptionMetrics} twoColumn />
          {hasVoiceQuality && (
            <MetricGrid label="Voice Quality" metrics={voiceQualityMetrics} twoColumn />
          )}
        </div>
      </div>
    );
  }

  // === FALLBACK: ORIGINAL AGGREGATED VIEW (for backwards compatibility) ===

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
