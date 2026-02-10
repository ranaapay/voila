/**
 * Test script for LiveKit Track Egress
 *
 * Usage:
 *   npx tsx scripts/test-egress.ts
 *
 * Prerequisites:
 *   1. WebSocket server running: npx tsx scripts/egress-ws-server.ts
 *   2. Active LiveKit room with published audio tracks
 */

// Load env from .env.local
import { readFileSync } from "fs";
try {
  const envContent = readFileSync(".env.local", "utf-8");
  for (const line of envContent.split("\n")) {
    const [key, ...valueParts] = line.split("=");
    if (key && valueParts.length > 0) {
      process.env[key.trim()] = valueParts.join("=").trim();
    }
  }
} catch {
  console.log("Note: .env.local not found, using existing env vars");
}

import {
  listRooms,
  getParticipants,
  startTrackEgress,
  stopEgress,
  listEgresses,
  buildEgressWebsocketUrl,
} from "../src/lib/livekit";
import { TrackType } from "@livekit/protocol";

const WEBSOCKET_URL = process.env.EGRESS_WEBSOCKET_URL || "ws://localhost:8765/egress";

async function main() {
  console.log("=== LiveKit Track Egress Test ===\n");

  // 1. List active rooms
  console.log("1. Listing active rooms...");
  const rooms = await listRooms();

  if (rooms.length === 0) {
    console.log("   No active rooms found.");
    console.log("   Start a voice test session first to create a room.\n");
    return;
  }

  console.log(`   Found ${rooms.length} room(s):`);
  for (const room of rooms) {
    console.log(`   - ${room.roomName} (sid: ${room.roomSid})`);
  }
  console.log("");

  // 2. Get participants and tracks from first room
  const targetRoom = rooms[0];
  console.log(`2. Getting participants in room: ${targetRoom.roomName}...`);

  const participants = await getParticipants(targetRoom.roomName);

  if (participants.length === 0) {
    console.log("   No participants in room yet.\n");
    return;
  }

  console.log(`   Found ${participants.length} participant(s):`);

  const audioTracks: Array<{
    participantIdentity: string;
    trackSid: string;
    trackName: string;
  }> = [];

  for (const p of participants) {
    console.log(`   - ${p.identity}`);
    for (const track of p.tracks) {
      const trackType =
        track.type === TrackType.AUDIO
          ? "AUDIO"
          : track.type === TrackType.VIDEO
            ? "VIDEO"
            : "DATA";
      console.log(`     - Track: ${track.sid} (${trackType}, ${track.name})`);

      if (track.type === TrackType.AUDIO && track.sid) {
        audioTracks.push({
          participantIdentity: p.identity,
          trackSid: track.sid,
          trackName: track.name,
        });
      }
    }
  }
  console.log("");

  if (audioTracks.length === 0) {
    console.log("   No audio tracks found to egress.\n");
    return;
  }

  // 3. Start egress for each audio track
  console.log(`3. Starting egress for ${audioTracks.length} audio track(s)...`);
  console.log(`   WebSocket URL: ${WEBSOCKET_URL}\n`);

  const egressIds: string[] = [];

  for (const track of audioTracks) {
    const wsUrl = buildEgressWebsocketUrl(WEBSOCKET_URL, {
      roomName: targetRoom.roomName,
      trackId: track.trackSid,
      participantIdentity: track.participantIdentity,
    });

    console.log(`   Starting egress for ${track.participantIdentity}...`);
    console.log(`   Track: ${track.trackSid}`);
    console.log(`   WS URL: ${wsUrl}`);

    try {
      const result = await startTrackEgress(
        targetRoom.roomName,
        track.trackSid,
        wsUrl
      );
      console.log(`   ✓ Egress started: ${result.egressId}\n`);
      egressIds.push(result.egressId);
    } catch (error) {
      console.error(
        `   ✗ Failed:`,
        error instanceof Error ? error.message : error
      );
      console.log("");
    }
  }

  if (egressIds.length === 0) {
    console.log("   No egresses started.\n");
    return;
  }

  // 4. List active egresses
  console.log("4. Active egresses:");
  const egresses = await listEgresses(targetRoom.roomName);
  for (const e of egresses) {
    console.log(`   - ${e.egressId} (status: ${e.status})`);
  }
  console.log("");

  // 5. Wait for user input to stop
  console.log("5. Egress is running. Audio is streaming to WebSocket server.");
  console.log("   Press Ctrl+C to stop egress and exit.\n");

  // Handle Ctrl+C
  process.on("SIGINT", async () => {
    console.log("\n\n6. Stopping egresses...");
    for (const egressId of egressIds) {
      try {
        await stopEgress(egressId);
        console.log(`   ✓ Stopped: ${egressId}`);
      } catch (error) {
        console.error(
          `   ✗ Failed to stop ${egressId}:`,
          error instanceof Error ? error.message : error
        );
      }
    }
    console.log("\nDone.");
    process.exit(0);
  });

  // Keep process alive
  await new Promise(() => {});
}

main().catch((error) => {
  console.error("Error:", error);
  process.exit(1);
});
