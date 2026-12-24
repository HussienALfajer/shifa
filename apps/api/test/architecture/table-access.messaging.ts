// The messaging module's tables for table-access.test.ts (spec A-09, slice A-09-02).

/**
 * A clinic's WhatsApp session, who accepted the risk, the opt-ins, the owner's trials, the receipts
 * of handled events and the day's integers; the super admin's stops and the platform's number
 * (audited by withPlatformAdmin()).
 */
export const MESSAGING_OWNED: readonly string[] = [
  'whatsappSession',
  'whatsappRiskAcceptance',
  'whatsappOptIn',
  'whatsappTest',
  'whatsappSeen',
  'messagingDaily',
  'messagingStop',
  'platformWhatsapp',
  // A-09-03: which events a clinic tells, its own wordings; patients' messages, their sends and
  // what a member does by hand
  'messageEvent',
  'messageWordingSet',
  'message',
  'messageAttempt',
  'messageTask',
  // A-09-04: patients' answers that a member decides, and what members are told of
  'messageReply',
  'notice',
  'noticeRead',
  'auditEvent',
];

/** What it reads outside them. */
export const MESSAGING_EXCEPTIONS: Readonly<Record<string, string>> = {
  tenant:
    'read: a message names the clinic; a suspended clinic sends none; the super admin’s list names clinics that need attention (A-09 criteria 31, 48, 58)',
  patient:
    'read: how many active charts the opt-ins are counted against (A-09 criterion 14); the name and phone a message is for, read as it leaves (criteria 6, 32)',
  membership:
    'read: who linked the number is named; the owners’ own channels are told of a change (A-09 criterion 14); a message names the doctor (criterion 6)',
  appointment:
    'read: a message is checked against its appointment as it leaves, so none tells of a moved or cancelled one (A-09 criteria 3, 32)',
  branch: 'read: a message names its branch and its hours are that branch’s (A-09 criteria 2, 6)',
  queueDelay: 'read: a delay’s message carries the minutes recorded (A-09 criterion 7)',
  roleAssignment:
    'read: only the clinic’s owners are told of its WhatsApp, and a branch’s senders of its tasks and replies (A-09 criteria 14, 43)',
  verifiedPhone:
    'read: a chart’s messages say when reception proved its phone (A-09 criteria 28, 37)',
  phoneProof: 'read: today’s proven and unfinished codes, as integers (A-09 criterion 31)',
  platformInbound: 'read: today’s hidden senders, as an integer (A-09 criterion 27)',
};
