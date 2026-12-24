// What the engine asks of modules that import this one (slice A-09-03): billing says which
// installments are due, and the patient app (A-11) which phones have an account and devices. Each is
// a global provider of its own module; until A-11 nobody has the app.
import type { MessageEventKey, Tx } from '@shifa/db';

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
