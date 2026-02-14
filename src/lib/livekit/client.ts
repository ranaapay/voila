import { AccessToken, RoomServiceClient, VideoGrant } from "livekit-server-sdk";
import type { LiveKitConfig, TokenOptions } from "./types";

/**
 * Get LiveKit configuration from environment variables
 * @throws Error if required environment variables are not set
 */
export function getLiveKitConfig(): LiveKitConfig {
  const url = process.env.LIVEKIT_URL;
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;

  if (!url || !apiKey || !apiSecret) {
    throw new Error(
      "LiveKit configuration missing. Set LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET in .env.local"
    );
  }

  return { url, apiKey, apiSecret };
}

/**
 * Check if LiveKit is configured (without throwing)
 */
export function isLiveKitConfigured(): boolean {
  return !!(
    process.env.LIVEKIT_URL &&
    process.env.LIVEKIT_API_KEY &&
    process.env.LIVEKIT_API_SECRET
  );
}

/**
 * Get a RoomServiceClient instance for managing rooms
 */
export function getRoomServiceClient(): RoomServiceClient {
  const { url, apiKey, apiSecret } = getLiveKitConfig();
  return new RoomServiceClient(url, apiKey, apiSecret);
}

/**
 * Create an access token for a participant to join a room
 */
export async function createAccessToken(
  options: TokenOptions
): Promise<string> {
  const { apiKey, apiSecret } = getLiveKitConfig();

  const at = new AccessToken(apiKey, apiSecret, {
    identity: options.identity,
    ttl: options.ttl ?? 3600, // Default 1 hour
  });

  const grant: VideoGrant = {
    room: options.roomName,
    roomJoin: true,
    canPublish: options.canPublish ?? true,
    canSubscribe: options.canSubscribe ?? true,
  };

  at.addGrant(grant);

  return await at.toJwt();
}
