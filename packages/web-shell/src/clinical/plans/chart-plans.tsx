// «الخطط» on the patient's chart (slice B-02-03): the same plans, written and offered without a visit;
// only a treatment that is not planned on its tooth yet waits for one.
import { useActiveClinic, useSignedIn } from '../../account/data.ts';
import { PlansTab } from './plans-tab.tsx';

/** As every date outside a visit is told: the clinics are in Syria. */
const ZONE = 'Asia/Damascus';

export function ChartPlans(props: {
  tenantId: string;
  patientId: string;
  isMinor: boolean;
  isOff: boolean;
  active: boolean;
}) {
  const session = useSignedIn();
  const clinic = useActiveClinic(session);
  const branchId = session?.branchId ?? clinic?.branches[0]?.id ?? null;
  return <PlansTab {...props} branchId={branchId} zone={ZONE} teeth={null} alerts={[]} />;
}
