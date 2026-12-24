// The queue module's reads outside its own tables for table-access.test.ts (spec A-05).
export const QUEUE_EXCEPTIONS: Readonly<Record<string, string>> = {
  appointment:
    'read: today’s appointments of a branch make its queues, and the automatic no-show finds the due bookings (A-05 criteria 1, 4); their changes go through the appointments module',
  membership:
    'read: a screen’s doctors are named in «الشاشات», its calls and its columns (A-05 criteria 17, 29; A-05-06)',
  room: 'read: a screen’s rooms are named in «الشاشات», its calls and its columns (A-05-06)',
  tenant: 'read: the waiting-room screen shows the clinic’s name (A-05 criterion 17; A-05-06)',
  branch: 'read: the waiting-room screen shows its branch’s name (A-05 criterion 17; A-05-06)',
  billingCommand:
    'read: one command id space, so a queue write refuses an id a billing write kept (A-06-08, backlog A-06-04b)',
};

/** The appointments module's reads outside its own tables (specs A-04, A-05). */
export const APPOINTMENT_EXCEPTIONS: Readonly<Record<string, string>> = {
  membership:
    'read: an appointment names its doctor; the member behind the user decides a doctor’s own calendar (A-04 criteria 10, 18)',
  queueEntry:
    'read: an appointment’s card and detail show its ticket number, arrival and place in the queue (A-05 criteria 7, 39)',
  queueOccurrence:
    'read: a slot appointment’s ticket names its shift occurrence on the card (A-05 criterion 7)',
  memberDevice:
    'read: the appointment’s history names the device of each queue move (A-05 criteria 27, 39)',
  queueDelay:
    'read: a waiting patient’s expected time on the card, list and detail adds the doctor’s delay (A-05 criteria 11, 12)',
};

/** Tables without a clinic, the super admin's (audited by withPlatformAdmin()). */
export const PLATFORM_OWNED: Readonly<Record<string, readonly string[]>> = {
  // A-07-04: the platform's clinical lists
  'clinical-lists': ['clinicalListReview', 'clinicalListChange'],
  // A-10-02: the voice packs
  voice: [
    'voicePackUpload',
    'voicePack',
    'voiceClipAudio',
    'voicePackClip',
    'voiceClipMark',
    'voicePackRelease',
  ],
};
