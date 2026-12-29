// «الأسنان» on the patient's chart (slice B-01-05; spec B-01a criterion 21): the same mouth, only to be
// read; recording is in a visit.
import { useIsPhone } from '../../auth/media.ts';
import type { Favourites } from './data.ts';
import { AccessNotice, MergedNotices } from './notices.tsx';
import { TeethTab } from './teeth-tab.tsx';
import { useDentalText } from './text.ts';
import { useRecording } from './use-recording.ts';
import { useChartTeeth } from './use-teeth.ts';

/** Nothing is recorded here, so nothing is offered first. */
const NONE: Favourites = {
  lists: { adult: [], child: [] },
  toggle: () => undefined,
  failed: false,
};

export function ChartTeeth({
  tenantId,
  patientId,
  active,
  isOff,
}: {
  tenantId: string;
  patientId: string;
  active: boolean;
  /** The clinic has the dental chart no more: what was recorded stays to be read. */
  isOff: boolean;
}) {
  const text = useDentalText();
  const phone = useIsPhone();
  const page = useChartTeeth(tenantId, patientId);
  const rec = useRecording({ page, writes: false, text, phone, active });
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <AccessNotice access={isOff ? 'off' : 'read'} isOpen={false} offline={null} text={text} />
      <MergedNotices page={page} rec={rec} text={text} />
      <TeethTab
        page={page}
        rec={rec}
        text={text}
        phone={phone}
        active={active}
        alerts={[]}
        favourites={NONE}
      />
    </div>
  );
}
