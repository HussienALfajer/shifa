// The charts that patients' accounts are linked to, for the patient app (spec A-11b criteria 8 to 12, 71;
// ADR-0063; slice A-11b-04), in the caller's transaction (RLS): who a chart says somebody is, to be
// compared and never answered, and the charts on a proven number, of which the patient is told a
// given name and the clinic.
import { patient, type Tx } from '@shifa/db';
import { and, asc, eq, inArray, or } from 'drizzle-orm';
import type { ChartIdentity } from './account-links.ts';
import { findChart } from './charts.ts';
import { viewerOf } from './visibility.ts';

export interface AppChart extends ChartIdentity {
  id: string;
  fileNumber: number;
  contactPhone: string;
  secondPhone: string | null;
  state: 'active' | 'archived' | 'merged';
}

const columns = {
  id: patient.id,
  fileNumber: patient.fileNumber,
  givenName: patient.givenName,
  fatherName: patient.fatherName,
  familyName: patient.familyName,
  sex: patient.sex,
  birthDate: patient.birthDate,
  birthDateEstimated: patient.birthDateEstimated,
  contactPhone: patient.contactPhone,
  secondPhone: patient.secondPhone,
  state: patient.state,
};

export async function appCharts(
  tx: Tx,
  ids: readonly string[],
): Promise<ReadonlyMap<string, AppChart>> {
  if (ids.length === 0) return new Map();
  const rows = await tx
    .select(columns)
    .from(patient)
    .where(inArray(patient.id, [...new Set(ids)]));
  return new Map(rows.map((r) => [r.id, r]));
}

/** A chart the member sees, for «حساب المريض». */
export async function chartForLinks(
  tx: Tx,
  scope: { tenantId: string; userId: string },
  roles: readonly string[],
  id: string,
): Promise<AppChart | null> {
  const viewer = await viewerOf(tx, scope.tenantId, scope.userId, roles);
  return (await findChart(tx, id, viewer)) ?? null;
}

/** The active charts whose first or second phone it is, the oldest first. */
export function chartsOfPhone(tx: Tx, phoneE164: string): Promise<AppChart[]> {
  return tx
    .select(columns)
    .from(patient)
    .where(
      and(
        eq(patient.state, 'active'),
        or(eq(patient.contactPhone, phoneE164), eq(patient.secondPhone, phoneE164)),
      ),
    )
    .orderBy(asc(patient.fileNumber));
}
