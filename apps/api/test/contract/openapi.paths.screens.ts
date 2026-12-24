// Paths of the production document kept beside openapi.test.ts: the waiting-room screen's own
// routes and the voice packs (A-10-02).

export const SCREEN_DEVICE_PATHS = [
  '/screen-devices/pairing-codes',
  '/screen-devices/pairing-codes/poll',
  '/screen/realtime-token',
  '/screen/state',
  '/screen/voice/clips',
  '/screen/voice/results',
];

/** The queue's own (A-05), its branch's voice and the call log (A-10-03). */
export const QUEUE_PATHS = [
  '/queue/calls',
  '/queue/calls/{callId}/undo',
  '/queue/entries/{appointmentId}/back-to-waiting',
  '/queue/entries/{appointmentId}/call',
  '/queue/entries/{appointmentId}/emergency',
  '/queue/entries/{appointmentId}/move',
  '/queue/entries/{appointmentId}/reopen',
  '/queue/entries/{appointmentId}/ticket',
  '/queue/mine',
  '/queue/screens',
  '/queue/screens/{id}',
  '/queue/screens/{id}/pair',
  '/queue/screens/{id}/revoke',
  '/queue/screens/{id}/test',
  '/queue/search',
  '/queue/settings',
  '/queue/settings/branch/{branchId}',
  '/queue/settings/doctors/{memberId}',
  '/queue/today',
  '/queue/voice',
  '/queue/voice/clips',
  '/queue/voice/mute',
  '/queue/voice/results',
  '/queue/walk-in-options',
  '/queue/walk-ins',
  '/queue/{queueId}/delay',
  '/queue/{queueId}/list',
  '/queue/{queueId}/next',
  '/queue/{queueId}/recall',
  '/queue/{queueId}/room',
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
  '/voice/clips/{sha256}',
];
