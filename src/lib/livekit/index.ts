// LiveKit SDK client
export {
  getLiveKitConfig,
  isLiveKitConfigured,
  getRoomServiceClient,
  createAccessToken,
} from "./client";

// Room management
export {
  generateRoomName,
  createRoom,
  deleteRoom,
  listRooms,
  roomExists,
  generateAgentCredentials,
  generateCallerToken,
  getParticipants,
  removeParticipant,
  dispatchAgentToRoom,
} from "./room-manager";

// Track Egress (stream audio to WebSocket)
export {
  getEgressClient,
  startTrackEgress,
  stopEgress,
  listEgresses,
  buildEgressWebsocketUrl,
  type TrackEgressResult,
} from "./egress-client";

// Types
export type {
  LiveKitSessionStatus,
  RoomInfo,
  AgentCredentials,
  RoomOptions,
  TokenOptions,
  LiveKitConfig,
} from "./types";

export { PARTICIPANT_PREFIX } from "./types";
