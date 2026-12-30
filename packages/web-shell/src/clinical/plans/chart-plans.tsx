// «الخطط» on the patient's chart (slices B-02-03, B-02-05): the same plans, written and offered without a
// visit, where only a treatment that is not planned on its tooth yet waits for one; and for who does not
// open the record, the offers alone (desk-plans.tsx).
import { useActiveClinic, useSignedIn } from '../../account/data.ts';
import { holds } from '../../patients/data.ts';
import type { SessionView } from '../../session.ts';
import type { ClosedWhy } from '../chart/data.ts';
import { PlansConsents } from '../consents/plans-consents.tsx';
import { DeskPlans } from './desk-plans.tsx';
import type { PlanPatient } from './place.ts';
import { PlansTab } from './plans-tab.tsx';

/** As every date outside a visit is told: the clinics are in Syria. */
export const ZONE = 'Asia/Damascus';

/** The record is closed to them, and what was offered is not: not of a patient they may not see. */
export const seesOffers = (session: SessionView | undefined, why: ClosedWhy): boolean =>
  why !== 'notYours' && holds(session, 'dental.plans.view');

export function ChartPlans({
  atDesk,
  active,
  ...props
}: {
  /** `seesOffers`, of a record that is closed. */
  atDesk: boolean;
  tenantId: string;
  patient: PlanPatient;
  planId: string | null;
  isMinor: boolean;
  isOff: boolean;
  active: boolean;
}) {
  const session = useSignedIn();
  const clinic = useActiveClinic(session);
  if (atDesk) return <DeskPlans {...props} zone={ZONE} />;
  const branchId = session?.branchId ?? clinic?.branches[0]?.id ?? null;
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <PlansTab
        {...props}
        active={active}
        branchId={branchId}
        zone={ZONE}
        teeth={null}
        alerts={[]}
      />
      <PlansConsents
        of={{ tenantId: props.tenantId, patientId: props.patient.id, branchId }}
        active={active}
      />
    </div>
  );
}
