// What the engine asks of modules that import this one (slice A-09-03): billing says which
// installments are due, and the patient app (A-11) which phones have an account and devices. Each is
// a global provider of its own module; until A-11 nobody has the app.
import type { MessageEventKey, Tx } from '@shifa/db';
import type { RequestScope } from '../../../access/index.ts';

/** Billing's: provided by the billing module. */
export const INSTALLMENTS_PORT = Symbol('INSTALLMENTS_PORT');

export interface InstallmentsPort {
  /**
   * Who owes an installment on `day` and is to be reminded: not paid in full, its plan and invoice
   * standing, «لا تذكّر» off. One row per chart, with the branch of its first invoice.
   */
  due(
    tx: Tx,
    day: string,
    patientIds?: readonly string[],
  ): Promise<{ patientId: string; branchId: string }[]>;
}

/** The clinical module's (A-09-04): the follow-ups nobody booked. */
export const UNBOOKED_FOLLOW_UPS_PORT = Symbol('UNBOOKED_FOLLOW_UPS_PORT');

/** No clinical text: the visit, whose it is, and the date the doctor meant. */
export interface UnbookedFollowUpRow {
  visitId: string;
  patientId: string;
  memberId: string;
  branchId: string;
  /** `YYYY-MM-DD`. */
  dueOn: string;
}

export interface UnbookedFollowUpsPort {
  /** Those of a branch between two days, or those still unbooked among `visitIds`. */
  unbooked(
    tx: Tx,
    of: { branchId: string; from: string; to: string } | { visitIds: readonly string[] },
  ): Promise<UnbookedFollowUpRow[]>;
}

/** The appointments module's (A-09-04): a patient's «تأكيد». */
export const PATIENT_ANSWERS_PORT = Symbol('PATIENT_ANSWERS_PORT');

export interface PatientAnswersPort {
  /**
   * Confirms the booking, by the patient, with its history and audit rows; the caller holds the
   * appointment. What follows the commit (today's board) is returned.
   */
  confirm(
    tx: Tx,
    of: { tenantId: string; appointmentId: string; requestId: string },
  ): Promise<(scope: RequestScope) => Promise<void>>;
  /** Whether the patient or a member confirmed the booking after `at`. */
  confirmedAfter(tx: Tx, appointmentId: string, at: Date): Promise<boolean>;
}

/** What the truth of a message is asked of outside this module. */
export interface TruthPorts {
  installments: InstallmentsPort;
  followUps: UnbookedFollowUpsPort;
}

/** The patient app's (A-11). */
export const PATIENT_APP_PORT = Symbol('PATIENT_APP_PORT');

export interface AppDevice {
  id: string;
  /** Whose phone it is: the push names the line of this account's inbox. */
  accountId: string;
  /** The push service's token: never logged. */
  token: string;
  /**
   * Its push takes no other channel's place: go on at once (ADR-0038). Notifications denied, the
   * channel off, not seen for 7 days, or the phone of another account than the chart's own.
   */
  silent: boolean;
  /** It may hear of a follow-up or an installment: the chart's own number, or with its file open. */
  hearsPrivate: boolean;
  /**
   * The appointments it hears of alone, those its own session booked: the rest of this clinic is out of
   * its reach (ADR-0069). Null: it hears of all.
   */
  only: readonly string[] | null;
}

/** What only the patient, or who sees their file, hears of. */
export const PRIVATE_EVENTS: ReadonlySet<MessageEventKey> = new Set(['follow_up', 'installment']);

/** The phones a message goes to, of those of its chart. */
export const heardBy = (
  accounts: ReadonlyMap<string, readonly AppDevice[]>,
  of: { patientId: string; event: MessageEventKey; appointmentId: string | null },
): AppDevice[] =>
  (accounts.get(of.patientId) ?? []).filter(
    ({ hearsPrivate, only }) =>
      (hearsPrivate || !PRIVATE_EVENTS.has(of.event)) &&
      (only === null || (of.appointmentId !== null && only.includes(of.appointmentId))),
  );

/** A chart and the phone its messages go to. */
export interface AppChartPhone {
  patientId: string;
  phoneE164: string;
}

/** A message as the inbox keeps it: times and numbers, never the text. */
export interface InboxMessage extends AppChartPhone {
  id: string;
  event: MessageEventKey;
  /** The appointment a patient sees: of a move that was asked for, the one to be moved. */
  appointmentId: string | null;
  subjectAt: Date | null;
  queueNumber: number | null;
  expectedAt: Date | null;
  delayMinutes: number | null;
}

export interface PatientAppPort {
  /** The devices of the accounts linked to these charts, by chart; [] of one without a device. */
  devices(
    tx: Tx,
    charts: readonly AppChartPhone[],
    now: Date,
  ): Promise<ReadonlyMap<string, AppDevice[]>>;
  /** Writes the message to the inbox of each account of its chart, before any push; false for none. */
  inbox(tx: Tx, of: InboxMessage, now: Date): Promise<boolean>;
  /** WhatsApp took it to the chart's phone too. */
  carried(tx: Tx, of: AppChartPhone & { id: string }): Promise<void>;
  /** The push service no longer knows this device. */
  dead(tx: Tx, deviceId: string): Promise<void>;
}

/** Without the patient app. */
export const NO_PATIENT_APP: PatientAppPort = {
  devices: () => Promise.resolve(new Map()),
  inbox: () => Promise.resolve(false),
  carried: () => Promise.resolve(),
  dead: () => Promise.resolve(),
};
