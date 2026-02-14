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

// Egress (track streaming + room composite recording)
export {
  getEgressClient,
  startTrackEgress,
  stopEgress,
  stopEgressAndGetResult,
  listEgresses,
  buildEgressWebsocketUrl,
  startRoomCompositeAudioEgress,
  isEgressStorageConfigured,
  type TrackEgressResult,
  type RoomCompositeEgressResult,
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
