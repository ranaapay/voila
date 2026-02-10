/**
 * WebSocket Server for LiveKit Track Egress
 *
 * Receives raw PCM audio (pcm_s16le, typically 48kHz) from LiveKit Track Egress.
 *
 * Usage:
 *   npx tsx scripts/egress-ws-server.ts
 *
 * The server runs on ws://localhost:8765 by default.
 * Set EGRESS_WS_PORT environment variable to change the port.
 *
 * Audio format received:
 * - Format: pcm_s16le (16-bit signed little-endian PCM)
 * - Sample rate: 48000 Hz (typical for WebRTC)
 * - Channels: 1 (mono)
 * - Binary frames: raw audio samples
 * - Text frames: JSON events (e.g., {"muted": true})
 */

import { WebSocketServer, WebSocket } from "ws";
import * as fs from "fs";
import * as path from "path";

const PORT = parseInt(process.env.EGRESS_WS_PORT || "8765", 10);
const OUTPUT_DIR = path.join(process.cwd(), "uploads", "egress");

// Ensure output directory exists
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

interface ConnectionState {
  roomName: string;
  trackId: string;
  participant: string | null;
  sessionId: string | null;
  audioBuffer: Buffer[];
  totalBytes: number;
  startTime: Date;
  outputFile: string | null;
  writeStream: fs.WriteStream | null;
}

const connections = new Map<WebSocket, ConnectionState>();

const wss = new WebSocketServer({ port: PORT });

console.log(`[Egress WS] Server started on ws://localhost:${PORT}`);
console.log(`[Egress WS] Audio files will be saved to: ${OUTPUT_DIR}`);
console.log(
  `[Egress WS] Expected URL format: ws://localhost:${PORT}/egress?room=XXX&track=TR_XXX`
);
console.log("");

wss.on("connection", (ws, req) => {
  const url = new URL(req.url || "/", `http://localhost:${PORT}`);
  const roomName = url.searchParams.get("room") || "unknown-room";
  const trackId = url.searchParams.get("track") || "unknown-track";
  const participant = url.searchParams.get("participant");
  const sessionId = url.searchParams.get("session");

  // Create output filename
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outputFile = path.join(
    OUTPUT_DIR,
    `${roomName}_${trackId}_${timestamp}.pcm`
  );
  const writeStream = fs.createWriteStream(outputFile);

  const state: ConnectionState = {
    roomName,
    trackId,
    participant,
    sessionId,
    audioBuffer: [],
    totalBytes: 0,
    startTime: new Date(),
    outputFile,
    writeStream,
  };

  connections.set(ws, state);

  console.log(`[Egress WS] New connection:`);
  console.log(`  Room: ${roomName}`);
  console.log(`  Track: ${trackId}`);
  console.log(`  Participant: ${participant || "N/A"}`);
  console.log(`  Session: ${sessionId || "N/A"}`);
  console.log(`  Output: ${outputFile}`);

  ws.on("message", (data, isBinary) => {
    const state = connections.get(ws);
    if (!state) return;

    if (isBinary) {
      // Binary frame = raw PCM audio data
      const buffer = data as Buffer;
      state.totalBytes += buffer.length;
      state.audioBuffer.push(buffer);

      // Write to file
      if (state.writeStream) {
        state.writeStream.write(buffer);
      }

      // Log progress every 1MB
      if (state.totalBytes % (1024 * 1024) < buffer.length) {
        const mbReceived = (state.totalBytes / (1024 * 1024)).toFixed(2);
        const seconds =
          (Date.now() - state.startTime.getTime()) / 1000;
        console.log(
          `[Egress WS] Track ${state.trackId}: ${mbReceived}MB received (${seconds.toFixed(1)}s)`
        );
      }
    } else {
      // Text frame = JSON event
      try {
        const event = JSON.parse(data.toString());
        console.log(`[Egress WS] Track ${state.trackId} event:`, event);

        if (event.muted !== undefined) {
          console.log(
            `[Egress WS] Track ${state.trackId} ${event.muted ? "MUTED" : "UNMUTED"}`
          );
        }
      } catch (e) {
        console.log(`[Egress WS] Track ${state.trackId} text:`, data.toString());
      }
    }
  });

  ws.on("close", (code, reason) => {
    const state = connections.get(ws);
    if (!state) return;

    // Close file stream
    if (state.writeStream) {
      state.writeStream.end();
    }

    const duration = (Date.now() - state.startTime.getTime()) / 1000;
    const mbReceived = (state.totalBytes / (1024 * 1024)).toFixed(2);

    console.log(`[Egress WS] Connection closed for track ${state.trackId}`);
    console.log(`  Code: ${code}`);
    console.log(`  Reason: ${reason?.toString() || "N/A"}`);
    console.log(`  Duration: ${duration.toFixed(1)}s`);
    console.log(`  Total: ${mbReceived}MB`);
    console.log(`  Saved to: ${state.outputFile}`);
    console.log("");

    // Calculate audio duration (pcm_s16le @ 48kHz mono = 96000 bytes/second)
    const audioSeconds = state.totalBytes / 96000;
    console.log(`  Audio duration: ~${audioSeconds.toFixed(1)}s`);

    connections.delete(ws);
  });

  ws.on("error", (error) => {
    console.error(`[Egress WS] Error on track ${state.trackId}:`, error.message);
  });
});

// Handle graceful shutdown
process.on("SIGINT", () => {
  console.log("\n[Egress WS] Shutting down...");

  // Close all file streams
  for (const [ws, state] of connections) {
    if (state.writeStream) {
      state.writeStream.end();
    }
    ws.close();
  }

  wss.close(() => {
    console.log("[Egress WS] Server closed");
    process.exit(0);
  });
});

console.log("Press Ctrl+C to stop the server");
