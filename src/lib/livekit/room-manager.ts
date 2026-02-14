import { AgentDispatchClient } from "livekit-server-sdk";
import { DataPacket_Kind } from "@livekit/protocol";
import { getRoomServiceClient, createAccessToken, getLiveKitConfig } from "./client";
import type { RoomInfo, AgentCredentials, RoomOptions } from "./types";
import { PARTICIPANT_PREFIX } from "./types";

/**
 * Get the AgentDispatchClient for dispatching agents to rooms
 */
function getAgentDispatchClient(): AgentDispatchClient {
  const { url, apiKey, apiSecret } = getLiveKitConfig();
  return new AgentDispatchClient(url, apiKey, apiSecret);
}

/**
 * Generate a unique room name for a test session
 */
export function generateRoomName(sessionId: string): string {
  return `voila-test-${sessionId}`;
}

/**
 * Create a new LiveKit room
 */
export async function createRoom(
  roomName: string,
  options: RoomOptions = {}
): Promise<RoomInfo> {
  const client = getRoomServiceClient();

  const room = await client.createRoom({
    name: roomName,
    emptyTimeout: options.emptyTimeout ?? 300, // 5 minutes
    maxParticipants: options.maxParticipants ?? 10,
    // Enable agent analytics (requires LiveKit Cloud agent infrastructure for full features)
    metadata: JSON.stringify({
      type: "voila-voice-test",
      createdAt: new Date().toISOString(),
    }),
  });

  return {
    roomName: room.name,
    roomSid: room.sid,
  };
}

/**
 * Delete a LiveKit room
 */
export async function deleteRoom(roomName: string): Promise<void> {
  const client = getRoomServiceClient();
  await client.deleteRoom(roomName);
}

/**
 * List all active rooms
 */
export async function listRooms(): Promise<RoomInfo[]> {
  const client = getRoomServiceClient();
  const rooms = await client.listRooms();

  return rooms.map((room) => ({
    roomName: room.name,
    roomSid: room.sid,
  }));
}

/**
 * Check if a room exists
 */
export async function roomExists(roomName: string): Promise<boolean> {
  const rooms = await listRooms();
  return rooms.some((room) => room.roomName === roomName);
}

/**
 * Generate connection credentials for the agent under test
 */
export async function generateAgentCredentials(
  roomName: string,
  agentId: string
): Promise<AgentCredentials> {
  const { url } = getLiveKitConfig();

  const token = await createAccessToken({
    identity: `${PARTICIPANT_PREFIX.AGENT}${agentId}`,
    roomName,
    canPublish: true,
    canSubscribe: true,
  });

  return { token, url };
}

/**
 * Generate an access token for the caller agent
 */
export async function generateCallerToken(
  roomName: string,
  sessionId: string
): Promise<string> {
  return createAccessToken({
    identity: `${PARTICIPANT_PREFIX.CALLER}${sessionId}`,
    roomName,
    canPublish: true,
    canSubscribe: true,
  });
}

/**
 * Get participants in a room
 */
export async function getParticipants(roomName: string) {
  const client = getRoomServiceClient();
  return client.listParticipants(roomName);
}

/**
 * Remove a participant from a room
 */
export async function removeParticipant(
  roomName: string,
  identity: string
): Promise<void> {
  const client = getRoomServiceClient();
  await client.removeParticipant(roomName, identity);
}

export interface DispatchResult {
  dispatched: boolean;
  agentName: string | null;
  dispatchId: string | null;
  error: string | null;
}

/**
 * Dispatch a LiveKit Cloud agent to a room
 */
export async function dispatchAgentToRoom(
  roomName: string,
  agentName: string | null | undefined,
  metadata?: Record<string, unknown>
): Promise<DispatchResult> {
  if (!agentName) {
    console.log("[LiveKit] No agent name provided, skipping dispatch");
    return {
      dispatched: false,
      agentName: null,
      dispatchId: null,
      error: "No LiveKit agent name configured for this test run",
    };
  }

  try {
    const client = getAgentDispatchClient();

    console.log(`[LiveKit] Dispatching agent "${agentName}" to room "${roomName}"`);

    const dispatch = await client.createDispatch(roomName, agentName, {
      metadata: metadata ? JSON.stringify(metadata) : undefined,
    });

    console.log(`[LiveKit] Agent dispatched with ID: ${dispatch.id}`);

    return {
      dispatched: true,
      agentName,
      dispatchId: dispatch.id,
      error: null,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown dispatch error";
    console.error(`[LiveKit] Failed to dispatch agent "${agentName}":`, errorMessage);
    return {
      dispatched: false,
      agentName,
      dispatchId: null,
      error: errorMessage,
    };
  }
}

/**
 * Send a SHUTDOWN data message to all participants in a room.
 * Agents listen for this and save recordings before exiting.
 */
export async function sendShutdownSignal(roomName: string): Promise<void> {
  const client = getRoomServiceClient();
  const data = new TextEncoder().encode(JSON.stringify({ type: "SHUTDOWN" }));
  await client.sendData(roomName, data, DataPacket_Kind.RELIABLE, {});
}
