import { SectionHeading } from "@/components/hardware/section-heading";
import { WaveformPlayer } from "@/components/audio/waveform-player";

interface SessionPlayerProps {
  audioUrl?: string;
  label?: string;
}

export function SessionPlayer({
  audioUrl,
  label = "Session Recording",
}: SessionPlayerProps) {
  return (
    <div className="glass-bezel">
      <SectionHeading className="!mb-6">{label}</SectionHeading>
      {audioUrl ? (
        <WaveformPlayer audioUrl={audioUrl} />
      ) : (
        <div className="flex items-center justify-center h-12 text-[11px] text-[#444] font-mono">
          No recording available
        </div>
      )}
    </div>
  );
}
