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
  /** The push service's token: never logged. */
  token: string;
  /** Notifications denied, the channel off, or not seen for 7 days: go on at once (ADR-0038). */
  silent: boolean;
}

export interface PatientAppPort {
  /** The devices of the phones that have a verified account, by phone. */
  devices(tx: Tx, phones: readonly string[]): Promise<ReadonlyMap<string, AppDevice[]>>;
  /** Writes the message to the account's inbox, before any push; false without an account. */
  inbox(
    tx: Tx,
    of: { phoneE164: string; messageId: string; event: MessageEventKey; text: string },
  ): Promise<boolean>;
  /** The push service no longer knows this device. */
  dead(tx: Tx, deviceId: string): Promise<void>;
}

/** Until A-11 no phone has the app. */
export const NO_PATIENT_APP: PatientAppPort = {
  devices: () => Promise.resolve(new Map()),
  inbox: () => Promise.resolve(false),
  dead: () => Promise.resolve(),
};
