// Paths of the production document kept beside openapi.test.ts: the waiting-room screen's own
// routes and the voice packs (A-10-02).

export const SCREEN_DEVICE_PATHS = [
  '/screen-devices/pairing-codes',
  '/screen-devices/pairing-codes/poll',
  '/screen/realtime-token',
  '/screen/state',
  '/screen/voice/clips',
];

/** The super admin's voice packs (A-10-02). */
export const VOICE_PACK_PATHS = [
  '/platform/voice-packs',
  '/platform/voice-packs/uploads',
  '/platform/voice-packs/uploads/{uploadId}/chunks/{offset}',
  '/platform/voice-packs/uploads/{uploadId}/commit',
  '/platform/voice-packs/{id}/clips',
  '/platform/voice-packs/{id}/clips/{key}/audio',
  '/platform/voice-packs/{id}/clips/{key}/mark',
  '/platform/voice-packs/{id}/publish',
  '/platform/voice-packs/{id}/restore',
  '/queue/voice/clips',
  '/voice/clips/{sha256}',
];
