"use client";

import { useRef, useCallback, useEffect, useState } from "react";
import type WaveSurferType from "wavesurfer.js";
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

// Bar dimensions
const BAR_WIDTH = 3;
const BAR_GAP = 2;
const BAR_RADIUS = 2;

function getSpeakerAtTime(
  timeMs: number,
  turns: TurnTelemetry[],
): "caller" | "agent" | null {
  for (const turn of turns) {
    if (timeMs >= turn.vadStartMs && timeMs <= turn.vadEndMs) {
      return turn.speaker as "caller" | "agent";
    }
  }
  return null;
}

function createSpeakerRenderFunction(
  turns: TurnTelemetry[],
  totalDurationMs: number,
) {
  return (
    peaks: (Float32Array | number[])[],
    ctx: CanvasRenderingContext2D,
  ) => {
    const { width, height } = ctx.canvas;
    const isProgress = ctx.canvas.getAttribute("part") === "progress";

    const channel = peaks[0];
    const len = channel.length;
    const step = BAR_WIDTH + BAR_GAP;
    const halfH = height / 2;

    // Wave canvas = dimmer (unplayed), progress canvas = brighter (played)
    const callerColor = isProgress
      ? "rgba(96, 165, 250, 0.85)"
      : "rgba(96, 165, 250, 0.35)";
    const agentColor = isProgress
      ? "rgba(74, 222, 128, 0.85)"
      : "rgba(74, 222, 128, 0.35)";
    const silenceColor = isProgress
      ? "rgba(255, 255, 255, 0.55)"
      : "rgba(255, 255, 255, 0.15)";

    ctx.clearRect(0, 0, width, height);

    // Manually normalize peaks since WaveSurfer doesn't normalize for custom renderFunction
    let maxPeak = 0;
    for (let i = 0; i < len; i++) {
      const v = Math.abs(Number(channel[i]) || 0);
      if (v > maxPeak) maxPeak = v;
    }
    const scale = maxPeak > 0 ? 1 / maxPeak : 1;

    for (let x = 0; x < width; x += step) {
      const startIdx = Math.floor((x / width) * len);
      const endIdx = Math.max(startIdx + 1, Math.floor(((x + step) / width) * len));
      let peak = 0;
      for (let i = startIdx; i < endIdx; i++) {
        peak = Math.max(peak, Math.abs(Number(channel[i]) || 0));
      }
      peak *= scale;
      const barH = Math.max(1, peak * halfH);

      const timeMs = (x / width) * totalDurationMs;
      const speaker = getSpeakerAtTime(timeMs, turns);

      if (speaker === "caller") {
        ctx.fillStyle = callerColor;
      } else if (speaker === "agent") {
        ctx.fillStyle = agentColor;
      } else {
        ctx.fillStyle = silenceColor;
      }

      ctx.beginPath();
      ctx.roundRect(x, halfH - barH, BAR_WIDTH, barH * 2, BAR_RADIUS);
      ctx.fill();
    }
  };
}

export function WaveformPlayer({
  audioUrl,
  turns,
  totalDurationMs,
}: WaveformPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const wavesurferRef = useRef<WaveSurferType | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const hasTurns =
    turns && turns.length > 0 && totalDurationMs && totalDurationMs > 0;

  useEffect(() => {
    if (!containerRef.current) return;

    let ws: WaveSurferType | null = null;

    import("wavesurfer.js").then(({ default: WaveSurfer }) => {
      if (!containerRef.current) return;

      const baseOptions = {
        container: containerRef.current,
        url: audioUrl,
        cursorColor: "#ff3333",
        cursorWidth: 2,
        height: 48,
        normalize: true,
        dragToSeek: true,
      };

      ws = hasTurns
        ? WaveSurfer.create({
            ...baseOptions,
            renderFunction: createSpeakerRenderFunction(turns!, totalDurationMs!),
          })
        : WaveSurfer.create({
            ...baseOptions,
            waveColor: "rgba(255, 255, 255, 0.2)",
            progressColor: "rgba(255, 255, 255, 0.55)",
            barWidth: BAR_WIDTH,
            barGap: BAR_GAP,
            barRadius: BAR_RADIUS,
          });

      ws.on("ready", () => setDuration(ws!.getDuration()));
      ws.on("play", () => setIsPlaying(true));
      ws.on("pause", () => setIsPlaying(false));
      ws.on("timeupdate", (time) => setCurrentTime(time));

      wavesurferRef.current = ws;
    });

    return () => {
      ws?.destroy();
    };
  }, [audioUrl, hasTurns, turns, totalDurationMs]);

  const handlePlayPause = useCallback(() => {
    wavesurferRef.current?.playPause();
  }, []);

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
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <rect x="6" y="4" width="4" height="16" rx="1" />
              <rect x="14" y="4" width="4" height="16" rx="1" />
            </svg>
          ) : (
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <path d="M8 5v14l11-7z" />
            </svg>
          )}
        </button>

        {/* Waveform */}
        <div className="relative flex-1 min-w-0">
          <div ref={containerRef} className="waveform-container" />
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
            <div
              className="led led-active !bg-blue-500"
              style={{ boxShadow: "0 0 8px rgba(59, 130, 246, 0.6)" }}
            />
            <span className="text-[#666] font-semibold tracking-[0.5px]">
              CALLER
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="led led-active" />
            <span className="text-[#666] font-semibold tracking-[0.5px]">
              AGENT
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
