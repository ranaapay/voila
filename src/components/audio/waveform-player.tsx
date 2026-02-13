"use client";

import { useRef, useCallback, useEffect, useState } from "react";
import WaveSurfer from "wavesurfer.js";
import { cn } from "@/lib/utils";
import type { TurnTelemetry } from "@/db/schema/voice-telemetry";

interface WaveformPlayerProps {
  audioUrl: string;
  turns?: TurnTelemetry[];
  totalDurationMs?: number;
}

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

export function WaveformPlayer({ audioUrl, turns, totalDurationMs }: WaveformPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const wavesurferRef = useRef<WaveSurfer | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    if (!containerRef.current) return;

    const ws = WaveSurfer.create({
      container: containerRef.current,
      url: audioUrl,
      waveColor: "rgba(255, 255, 255, 0.2)",
      progressColor: "rgba(255, 255, 255, 0.55)",
      cursorColor: "#ff3333",
      cursorWidth: 2,
      barWidth: 3,
      barGap: 2,
      barRadius: 2,
      height: 48,
      normalize: true,
      dragToSeek: true,
    });

    ws.on("ready", () => setDuration(ws.getDuration()));
    ws.on("play", () => setIsPlaying(true));
    ws.on("pause", () => setIsPlaying(false));
    ws.on("timeupdate", (time) => setCurrentTime(time));

    wavesurferRef.current = ws;

    return () => {
      ws.destroy();
    };
  }, [audioUrl]);

  const handlePlayPause = useCallback(() => {
    wavesurferRef.current?.playPause();
  }, []);

  const hasTurns = turns && turns.length > 0 && totalDurationMs && totalDurationMs > 0;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        {/* Play / Pause button */}
        <button
          onClick={handlePlayPause}
          className="waveform-play-btn shrink-0"
          aria-label={isPlaying ? "Pause" : "Play"}
        >
          {isPlaying ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="4" width="4" height="16" rx="1" />
              <rect x="14" y="4" width="4" height="16" rx="1" />
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          )}
        </button>

        {/* Waveform with timeline behind */}
        <div className="relative flex-1 min-w-0">
          {/* Timeline segments layer (behind) */}
          {hasTurns && (
            <div className="absolute inset-x-0 bottom-0 h-[3px] rounded overflow-hidden z-[2]">
              {turns.map((turn) => {
                const left = (turn.vadStartMs / totalDurationMs) * 100;
                const width = ((turn.vadEndMs - turn.vadStartMs) / totalDurationMs) * 100;
                return (
                  <div
                    key={turn.turnIndex}
                    className={cn(
                      "absolute top-0 h-full rounded-sm",
                      turn.speaker === "caller"
                        ? "bg-blue-500/70"
                        : "bg-green-500/70"
                    )}
                    style={{
                      left: `${left}%`,
                      width: `${Math.max(width, 0.5)}%`,
                    }}
                  />
                );
              })}
            </div>
          )}

          {/* Waveform layer (on top) */}
          <div ref={containerRef} className="waveform-container relative z-[1]" />
        </div>

        {/* Time */}
        <span className="text-[11px] font-mono tabular-nums text-[#555] shrink-0">
          {formatTime(currentTime)}
          <span className="text-[#333]"> / </span>
          {formatTime(duration)}
        </span>
      </div>

      {/* Legend */}
      {hasTurns && (
        <div className="flex items-center gap-4 text-[10px] ml-[44px]">
          <div className="flex items-center gap-1.5">
            <div className="led led-active !bg-blue-500" style={{ boxShadow: "0 0 8px rgba(59, 130, 246, 0.6)" }} />
            <span className="text-[#666] font-semibold tracking-[0.5px]">CALLER</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="led led-active" />
            <span className="text-[#666] font-semibold tracking-[0.5px]">AGENT</span>
          </div>
        </div>
      )}
    </div>
  );
}
