// What the clinic's patients see by themselves in the app (spec A-11b criteria 21, 24, 56; slice
// A-11b-03): the owner's kinds, the day the app began for the clinic, and whether a paper issued now
// appears unless its doctor says otherwise. Read in the caller's transaction.
import { Inject, Injectable } from '@nestjs/common';
import { type DocumentKind, PATIENT_APP_DEFAULTS, type PatientAppKinds } from '@shifa/contracts';
import { patientAppSetup, type Tx, tenant } from '@shifa/db';
import { DEFAULT_TIME_ZONE, dayBounds, wallClockOf } from '../scheduling/index.ts';

/** The day the app goes live for every clinic (`YYYY-MM-DD`), or null: nothing appears by itself. */
export const PATIENT_APP_SINCE = Symbol('PATIENT_APP_SINCE');

const KIND_SWITCH = {
  prescription: 'prescription',
  sick_leave: 'sickLeave',
  medical_report: 'medicalReport',
  referral: 'referral',
  // Its way to the patient is the mouth itself (teeth-release.service.ts).
  dental_chart: null,
  // Its way is the plan (plan-release.service.ts).
  dental_offer: null,
  // By a press alone (spec B-02c criterion 16).
  dental_consent: null,
} as const satisfies Record<DocumentKind, keyof PatientAppKinds | null>;

export type AppSetupRow = typeof patientAppSetup.$inferSelect;

export async function appSetup(tx: Tx): Promise<AppSetupRow | undefined> {
  const [row] = await tx.select().from(patientAppSetup);
  return row;
}

export function kindsOf(row: AppSetupRow | undefined): PatientAppKinds {
  if (!row) return { ...PATIENT_APP_DEFAULTS.kinds };
  const { prescription, sickLeave, medicalReport, referral } = row;
  return { prescription, sickLeave, medicalReport, referral };
}

/** What the owner chose for the day itself (criteria 17, 20). */
export async function appDay(tx: Tx): Promise<{ nearDefault: number; selfCheckIn: boolean }> {
  const { nearDefault, selfCheckIn } = (await appSetup(tx)) ?? PATIENT_APP_DEFAULTS;
  return { nearDefault, selfCheckIn };
}

@Injectable()
export class PatientApp {
  constructor(@Inject(PATIENT_APP_SINCE) private readonly since: string | null) {}

  /** The day the app began for the clinic: the platform's, or the clinic's first day if later. */
  async appSince(tx: Tx): Promise<string | null> {
    if (this.since === null) return null;
    const [clinic] = await tx.select({ createdAt: tenant.createdAt }).from(tenant);
    if (!clinic) throw new Error('a clinic without its row');
    const first = wallClockOf(clinic.createdAt, DEFAULT_TIME_ZONE).date;
    return first > this.since ? first : this.since;
  }

  /** The first moment of that day; papers issued before it start hidden. */
  async startsAt(tx: Tx): Promise<Date | null> {
    const day = await this.appSince(tx);
    return day === null ? null : dayBounds(day, DEFAULT_TIME_ZONE).start;
  }

  /** Whether a paper of `kind` issued at `at` appears by itself. */
  async appears(tx: Tx, kind: DocumentKind, at: Date): Promise<boolean> {
    const key = KIND_SWITCH[kind];
    if (key === null) return false;
    const start = await this.startsAt(tx);
    return start !== null && at >= start && kindsOf(await appSetup(tx))[key];
  }
}
