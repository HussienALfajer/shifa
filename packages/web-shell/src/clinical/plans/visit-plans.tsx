// «الخطط» in an open visit (slice B-02-03): read once somebody looks at them, for the read is audited, and
// they stay as they were left while another tab is in front.
import { useState } from 'react';
import type { Visit } from '../data.ts';
import type { TeethPage } from '../teeth/use-teeth.ts';
import { ADULT, PlansTab } from './plans-tab.tsx';
import { usePlansText } from './words.ts';

export function VisitPlans({
  tenantId,
  visit,
  teeth,
  active,
}: {
  tenantId: string;
  visit: Visit;
  /** Null: this member does not record on them here. */
  teeth: TeethPage | null;
  active: boolean;
}) {
  const text = usePlansText();
  const [opened, setOpened] = useState(active);
  if (active && !opened) setOpened(true);
  if (!opened) return null;
  const { patient } = visit;
  return (
    <div role="tabpanel" aria-label={text('tabPlans')} hidden={!active}>
      <PlansTab
        tenantId={tenantId}
        patientId={patient.id}
        branchId={visit.branchId}
        zone={visit.timeZone}
        isMinor={patient.age.years < ADULT}
        // Signed, or taken away meanwhile: nothing more is recorded on them.
        teeth={teeth === null || teeth.view.state.kind === 'closed' ? null : teeth}
        alerts={visit.alerts}
        isOff={visit.teeth === 'off'}
        active={active}
      />
    </div>
  );
}
