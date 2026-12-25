// The tables of the patient's app (spec A-11b; slice A-11b-04) for table-access.test.ts: what the
// patient-app module owns, and what it and the modules it stands on reach of each other's.

export const PATIENT_APP_OWNED: readonly string[] = [
  // Codes one account gives another, tries by account or number, the doctors kept, papers opened
  'patientConsentCode',
  'patientTry',
  'patientFavourite',
  'releaseOpening',
  'auditEvent',
];

export const PATIENT_APP_EXCEPTIONS: Readonly<Record<string, string>> = {
  patientAccount:
    'the account of the session: its state, the number, the day it is deleted (criteria 3 to 6)',
  patientPerson: 'the people an account names, whose charts it links (criteria 7 to 12)',
  patientAccountProof: 'the proof of a number for a deletion, with what became of it (6, 52)',
  phoneProof: 'a deletion is a phone proof, used once (criterion 6)',
  patientDevice: 'the phones an account is told on, and «أجهزتي» (criteria 5, 28)',
  patientInbox: '«الإشعارات»: read, marked read, and written as news leaves (criterion 30)',
  chartLink:
    'whom a clinic’s news is for; every change but the erasing goes through the patients module',
  chartLinkAttempt: 'the tries to link a chart, counted per chart and number (criteria 8, 73)',
  healthSharing: 'an erased account’s own answers go from the clinics (criteria 6, 27)',
  onlineBooking: 'read: who booked, for the news of a turn and a deletion’s count (18, 51)',
  appointment: 'read: whose turn it is and when, for its news (criteria 15 to 20)',
  turnAlert: 'an erased account’s own alerts go (criterion 6)',
  appNews: 'the news of a clinic’s change, sent and removed (criteria 28 to 31)',
  patientRelease: 'read: the paper that is opened is still released (criterion 23)',
  branch: 'read: the branch whose code was typed, its day and its zone (criteria 20, 75)',
  tenant: 'read: news names its clinic; a suspended one tells nothing (criterion 30)',
  doctorListing: 'read: the doctor of an address, to be kept (criterion 60)',
  publicAddress: 'read: the clinic of an address, for the doctor to be kept (criterion 60)',
};

export const PATIENT_APP_WRITES: Readonly<Record<string, string>> = {
  patientAccount: 'asks for its deletion, takes it back and erases it (criteria 6, 51)',
  patientPerson: 'adds, corrects and removes the people of the account (criteria 7, 12)',
  patientAccountProof: 'the proof of a deletion: identified, claimed, done (criteria 6, 52)',
  phoneProof: 'marks the proof used, in the transaction that closes the account',
  patientDevice: 'registers a phone’s push address, and forgets one the service refused (28)',
  patientInbox: 'a line for each piece of news, and which were read (criterion 30)',
  chartLink: 'an erased account’s number goes from its ended links (criterion 6)',
  chartLinkAttempt:
    'counts a wrong year; an erased account’s tries go on counting, of nobody (criteria 8, 73)',
  healthSharing: 'an erased account’s answers are emptied and shared no more (criterion 6)',
  turnAlert: 'an erased account’s alerts go (criterion 6)',
  appNews: 'news that left, or that nobody is there for, is removed (criterion 28)',
};

/** What the patients module owns of the links (the links themselves came with A-11a-04). */
export const LINKS_OWNED: readonly string[] = ['chartLinkAttempt', 'healthSharing'];

export const IDENTITY_OF_PATIENTS: Readonly<Record<string, string>> = {
  patientAccount:
    'read: the accounts a number has or had, whose holder an identity paper is compared with (A-11b criteria 3, 74)',
};
export const CLINICAL_OF_PATIENTS: Readonly<Record<string, string>> = {
  healthSharing: 'what a patient told of their health, until the clinic reviewed it (A-11b 27)',
  releaseOpening: 'read: a released paper says whether it was opened (A-11b criterion 24)',
  roleAssignment:
    'read: whether the releasing doctor still releases, so the owner may take it back (OD-293)',
  permissionOverride: 'read: the same right, switched off for one doctor (OD-293)',
};
export const CLINICAL_WRITES: Readonly<Record<string, string>> = {
  healthSharing: 'the clinic’s review of what was told (A-11b criterion 27)',
};
export const REALTIME_OF_PATIENTS: Readonly<Record<string, string>> = {
  chartLink: 'read: which accounts follow a turn on their own channel (A-11b criterion 17)',
};
