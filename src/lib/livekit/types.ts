/**
 * LiveKit session status values
 */
export type LiveKitSessionStatus =
  | "pending"
  | "connecting"
  | "active"
  | "ended"
  | "failed";

/**
 * Room creation result
 */
export interface RoomInfo {
  roomName: string;
  roomSid: string;
}

/**
 * Agent connection credentials
 */
export interface AgentCredentials {
  token: string;
  url: string;
}

/**
 * Participant identity prefix
 */
export const PARTICIPANT_PREFIX = {
  AGENT: "agent-",
  CALLER: "caller-",
} as const;

/**
 * Room configuration options
 */
export interface RoomOptions {
  /** Time in seconds before empty room is deleted (default: 300) */
  emptyTimeout?: number;
  /** Maximum participants allowed (default: 10) */
  maxParticipants?: number;
}

/**
 * Token generation options
 */
export interface TokenOptions {
  /** Unique identity for the participant */
  identity: string;
  /** Room name to join */
  roomName: string;
  /** Whether participant can publish audio/video (default: true) */
  canPublish?: boolean;
  /** Whether participant can subscribe to others (default: true) */
  canSubscribe?: boolean;
  /** Token TTL in seconds (default: 3600 = 1 hour) */
  ttl?: number;
}

/**
 * LiveKit configuration from environment
 */
export interface LiveKitConfig {
  url: string;
  apiKey: string;
  apiSecret: string;
}
