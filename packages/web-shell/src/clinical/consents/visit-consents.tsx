// The consents of the patient of an open visit (slice B-02-10): read once «الخطط» was opened or something is
// planned on the teeth that are open, for the question at «تم اليوم» and what stands beside a treatment.
import { type ReactNode, useState } from 'react';
import type { Visit } from '../data.ts';
import { ADULT } from '../plans/plans-tab.tsx';
import type { TeethView } from '../teeth/teeth-view.ts';
import { ConsentsHere } from './consents.tsx';

export function VisitConsents({
  tenantId,
  visit,
  onPlans,
  view,
  children,
}: {
  tenantId: string;
  visit: Visit;
  /** «الخطط» is in front. */
  onPlans: boolean;
  view: TeethView;
  children: ReactNode;
}) {
  const { patient, teeth } = visit;
  const [seen, setSeen] = useState(onPlans);
  if (onPlans && !seen) setSeen(true);
  const isPlanned =
    view.mouth?.records.some((r) => r.ended === null && r.values.status === 'planned') === true;
  const reads = teeth === 'record' || teeth === 'read';
  return (
    <ConsentsHere
      of={{
        ...{ tenantId, patient, zone: visit.timeZone, visitId: visit.id },
        isMinor: patient.age.years < ADULT,
      }}
      enabled={seen || (reads && isPlanned)}
    >
      {children}
    </ConsentsHere>
  );
}
