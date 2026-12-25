// The queue module's tables, and its reads outside them, for table-access.test.ts (spec A-05).

/**
 * A-05-02: the day's occurrences, queue entries, kept commands and reception devices (audited per
 * move); an appointment's status and history go through the appointments module. A-05-03: each
 * doctor × branch's walk-in rule and default room.
 */
export const QUEUE_OWNED: readonly string[] = [
  'queueOccurrence',
  'queueEntry',
  'queueCommand',
  'memberDevice',
  'queueSetting',
  // A-05-04: calls and recalls, the occurrence's delays, a doctor's room for a day
  'queueCall',
  'queueDelay',
  'queueDoctorRoom',
  // A-05-06: a branch's waiting-room screens
  'queueScreen',
  // A-05-07: tickets' QR token hashes
  'queueTicketToken',
  // A-05-08: the change feed (rows written by triggers; read and pruned by the offline pull)
  'offlineCounter',
  'offlineChange',
  // A-05-09: the uploaded offline commands' stored results
  'offlineCommand',
  // A-10-03: a branch's voice, its rooms' phrases, its screens' sound, what became of each call
  'queueVoice',
  'queueVoiceRoom',
  'queueVoiceScreen',
  'queueCallResult',
  // A-11b-04: how near each account is told of its turn
  'turnAlert',
  'auditEvent',
];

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
    'read: an appointment’s card and detail show its ticket number, arrival and place in the queue (A-05 criteria 7, 39); a move forgets an arrival taken back on the day it had (A-11b criterion 75)',
  turnAlert: 'a move forgets what was told of the turn it had (A-11b criterion 16)',
  queueOccurrence:
    'read: a slot appointment’s ticket names its shift occurrence on the card (A-05 criterion 7)',
  memberDevice:
    'read: the appointment’s history names the device of each queue move (A-05 criteria 27, 39)',
  queueDelay:
    'read: a waiting patient’s expected time on the card, list and detail adds the doctor’s delay (A-05 criteria 11, 12)',
  bookingHold: 'read: the calendar shows a time held online (A-11a criterion 60)',
  onlineBooking: 'read: the detail shows who booked online and what they wrote (A-11a 34, 36)',
  chartLink: 'read: the detail says whether the chart books by an account (A-11a criterion 40)',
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
