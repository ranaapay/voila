import { SectionHeading } from "@/components/hardware/section-heading";
import { WaveformPlayer } from "@/components/audio/waveform-player";
import type { TurnTelemetry } from "@/db/schema/voice-telemetry";

interface SessionPlayerProps {
  audioUrl: string;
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
      <WaveformPlayer
        audioUrl={audioUrl}
        turns={turns}
        totalDurationMs={totalDurationMs}
      />
    </div>
  );
}
