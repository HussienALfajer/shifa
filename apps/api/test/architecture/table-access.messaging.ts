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
  'auditEvent',
];

/** What it reads outside them. */
export const MESSAGING_EXCEPTIONS: Readonly<Record<string, string>> = {
  tenant:
    'read: a message names the clinic; a suspended clinic sends none; the super admin’s list names clinics that need attention (A-09 criteria 31, 48, 58)',
  patient: 'read: how many active charts the opt-ins are counted against (A-09 criterion 14)',
  membership:
    'read: who linked the number is named; the owners’ own channels are told of a change (A-09 criterion 14)',
  roleAssignment: 'read: only the clinic’s owners are told (A-09 criterion 14)',
  phoneProof: 'read: today’s proven and unfinished codes, as integers (A-09 criterion 31)',
  platformInbound: 'read: today’s hidden senders, as an integer (A-09 criterion 27)',
};
