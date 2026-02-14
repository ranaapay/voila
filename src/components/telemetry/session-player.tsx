import { SectionHeading } from "@/components/hardware/section-heading";
import { WaveformPlayer } from "@/components/audio/waveform-player";
import type { TurnTelemetry } from "@/db/schema/voice-telemetry";

interface SessionPlayerProps {
  audioUrl?: string;
  label?: string;
  turns?: TurnTelemetry[];
  totalDurationMs?: number;
}

export function SessionPlayer({
  audioUrl,
  label = "Session Recording",
  turns,
  totalDurationMs,
}: SessionPlayerProps) {
  return (
    <div className="glass-bezel">
      <SectionHeading className="!mb-6">{label}</SectionHeading>
      {audioUrl ? (
        <WaveformPlayer
          audioUrl={audioUrl}
          turns={turns}
          totalDurationMs={totalDurationMs}
        />
      ) : (
        <div className="flex items-center justify-center h-12 text-[11px] text-[#444] font-mono">
          No recording available
        </div>
      )}
    </div>
  );
}
