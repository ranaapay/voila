import { EgressClient } from "livekit-server-sdk";
import { getLiveKitConfig } from "./client";

/**
 * Get the EgressClient for managing track/room egress
 */
export function getEgressClient(): EgressClient {
  const { url, apiKey, apiSecret } = getLiveKitConfig();
  return new EgressClient(url, apiKey, apiSecret);
}

export interface TrackEgressResult {
  egressId: string;
  roomName: string;
  trackId: string;
  websocketUrl: string;
}

/**
 * Start streaming an audio track to a WebSocket server as raw PCM
 *
 * Audio format:
 * - Format: pcm_s16le (16-bit signed little-endian)
 * - Sample rate: matches incoming (typically 48kHz)
 * - Binary frames: raw audio data
 * - Text frames: JSON events (e.g., {"muted": true})
 *
 * @param roomName - The room containing the track
 * @param trackId - The track ID to stream (e.g., "TR_xxxxx")
 * @param websocketUrl - Your WebSocket server URL (e.g., "wss://your-server.com/egress")
 * @returns EgressInfo with egressId for managing the egress
 */
export async function startTrackEgress(
  roomName: string,
  trackId: string,
  websocketUrl: string
): Promise<TrackEgressResult> {
  const client = getEgressClient();

  console.log(
    `[Egress] Starting track egress: room=${roomName}, track=${trackId}, ws=${websocketUrl}`
  );

  const info = await client.startTrackEgress(roomName, websocketUrl, trackId);

  console.log(`[Egress] Track egress started with ID: ${info.egressId}`);

  return {
    egressId: info.egressId,
    roomName,
    trackId,
    websocketUrl,
  };
}

/**
 * Stop an active egress
 */
export async function stopEgress(egressId: string): Promise<void> {
  const client = getEgressClient();
  console.log(`[Egress] Stopping egress: ${egressId}`);
  await client.stopEgress(egressId);
  console.log(`[Egress] Egress stopped: ${egressId}`);
}

/**
 * List all active egresses (optionally filtered by room)
 */
export async function listEgresses(roomName?: string) {
  const client = getEgressClient();
  const egresses = await client.listEgress({ roomName });
  return egresses;
}

/**
 * Build a WebSocket URL with query parameters for track identification
 * This helps your STT server identify which track the audio belongs to
 */
export function buildEgressWebsocketUrl(
  baseUrl: string,
  params: {
    roomName: string;
    trackId: string;
    participantIdentity?: string;
    sessionId?: string;
  }
): string {
  const url = new URL(baseUrl);
  url.searchParams.set("room", params.roomName);
  url.searchParams.set("track", params.trackId);
  if (params.participantIdentity) {
    url.searchParams.set("participant", params.participantIdentity);
  }
  if (params.sessionId) {
    url.searchParams.set("session", params.sessionId);
  }
  return url.toString();
}
