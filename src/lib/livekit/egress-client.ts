import { EgressClient } from "livekit-server-sdk";
import { EncodedFileOutput, EncodedFileType, S3Upload } from "@livekit/protocol";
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

// === Room Composite Egress (merged audio recording to R2/S3) ===

interface EgressStorageConfig {
  accessKey: string;
  secret: string;
  bucket: string;
  region: string;
  endpoint: string;
  forcePathStyle: boolean;
}

function getEgressStorageConfig(): EgressStorageConfig | null {
  const accessKey = process.env.EGRESS_S3_ACCESS_KEY;
  const secret = process.env.EGRESS_S3_SECRET;
  const bucket = process.env.EGRESS_S3_BUCKET;
  const region = process.env.EGRESS_S3_REGION || "auto";
  const endpoint = process.env.EGRESS_S3_ENDPOINT;
  const forcePathStyle = process.env.EGRESS_S3_FORCE_PATH_STYLE === "true";

  if (!accessKey || !secret || !bucket || !endpoint) {
    return null;
  }

  return { accessKey, secret, bucket, region, endpoint, forcePathStyle };
}

export function isEgressStorageConfigured(): boolean {
  return getEgressStorageConfig() !== null;
}

export interface RoomCompositeEgressResult {
  egressId: string;
  roomName: string;
}

/**
 * Start a Room Composite Egress that records ALL participants' audio
 * mixed into a single OGG file uploaded to R2/S3.
 */
export async function startRoomCompositeAudioEgress(
  roomName: string,
  sessionId: string
): Promise<RoomCompositeEgressResult> {
  const storageConfig = getEgressStorageConfig();
  if (!storageConfig) {
    throw new Error(
      "Egress storage not configured. Set EGRESS_S3_ACCESS_KEY, EGRESS_S3_SECRET, EGRESS_S3_BUCKET, EGRESS_S3_ENDPOINT."
    );
  }

  const client = getEgressClient();

  const s3Upload = new S3Upload({
    accessKey: storageConfig.accessKey,
    secret: storageConfig.secret,
    region: storageConfig.region,
    endpoint: storageConfig.endpoint,
    bucket: storageConfig.bucket,
    forcePathStyle: storageConfig.forcePathStyle,
  });

  const fileOutput = new EncodedFileOutput({
    fileType: EncodedFileType.OGG,
    filepath: `voila-recordings/${sessionId}/{room_name}-{time}`,
    output: { case: "s3", value: s3Upload },
  });

  console.log(
    `[Egress] Starting room composite audio egress: room=${roomName}, session=${sessionId}`
  );

  const info = await client.startRoomCompositeEgress(roomName, fileOutput, {
    audioOnly: true,
  });

  console.log(`[Egress] Room composite egress started: ${info.egressId}`);

  return {
    egressId: info.egressId,
    roomName,
  };
}

/**
 * Stop an egress and return the result info (including file location).
 */
export async function stopEgressAndGetResult(egressId: string) {
  const client = getEgressClient();
  console.log(`[Egress] Stopping egress and getting result: ${egressId}`);
  const info = await client.stopEgress(egressId);
  console.log(
    `[Egress] Egress stopped. Status: ${info.status}, files: ${info.fileResults.length}`
  );
  return info;
}
