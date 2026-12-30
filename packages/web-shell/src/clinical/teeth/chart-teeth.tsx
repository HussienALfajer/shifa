// «الأسنان» on the patient's chart (slice B-01-05; spec B-01a criterion 21): the same mouth, only to be
// read; recording is in a visit.
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useActiveClinic, useSignedIn } from '../../account/data.ts';
import { useIsPhone } from '../../auth/media.ts';
import { PatientSex } from '../charging/words.ts';
import { useAttached } from '../files/uploads.tsx';
import { InPlans } from '../plans/in-plans.tsx';
import type { Favourites } from './data.ts';
import { AccessNotice, MergedNotices } from './notices.tsx';
import { DayBar, DayNotice } from './old-day.tsx';
import type { ReadSubject } from './reading-over.tsx';
import { TeethTab } from './teeth-tab.tsx';
import { useDentalText } from './text.ts';
import { useReading } from './use-reading.ts';
import { useRecording } from './use-recording.ts';
import { useChartTeeth } from './use-teeth.ts';

/** Nothing is recorded here, so nothing is offered first. */
const NONE: Favourites = {
  lists: { adult: [], child: [] },
  toggle: null,
  failed: false,
};

export function ChartTeeth({
  tenantId,
  patientId,
  name,
  sex,
  active,
  isOff,
  filesTurn,
}: {
  tenantId: string;
  patientId: string;
  /** The patient's. */
  name: string;
  sex: 'male' | 'female';
  active: boolean;
  /** The clinic has the dental chart no more: what was recorded stays to be read. */
  isOff: boolean;
  /** Moves on when the gallery changed a file: a photo's teeth, or whether it is shown. */
  filesTurn: number;
}) {
  const text = useDentalText();
  const phone = useIsPhone();
  const live = useChartTeeth(tenantId, patientId);
  const reading = useReading(live);
  const { page, day } = reading;
  const session = useSignedIn();
  const clinic = useActiveClinic(session);
  const branchId = session?.branchId ?? clinic?.branches[0]?.id ?? null;
  const { reread } = live;
  const again = useCallback(() => void reread(), [reread]);
  useAttached(patientId, again);
  // Once for all that changed there, when the teeth are next in front (each reading is audited).
  const turn = useRef(filesTurn);
  useEffect(() => {
    if (!active || turn.current === filesTurn) return;
    turn.current = filesTurn;
    again();
  }, [active, filesTurn, again]);
  const zone = live.view.read?.timeZone ?? 'UTC';
  const { online } = live;
  const subject = useMemo<ReadSubject>(
    () => ({
      tenantId,
      patientId,
      name,
      sex,
      branchId,
      visitId: null,
      zone,
      online,
      adds: false,
      onChanged: again,
    }),
    [tenantId, patientId, name, sex, branchId, zone, online, again],
  );
  const rec = useRecording({ page, writes: false, text, phone, active });
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <AccessNotice access={isOff ? 'off' : 'read'} isOpen={false} offline={null} text={text} />
      <MergedNotices page={live} rec={rec} text={text} />
      {day !== null && live.view.mouth !== null && (
        <DayNotice mouth={live.view.mouth} day={day} text={text} />
      )}
      <PatientSex value={sex}>
        <InPlans of={{ tenantId, patientId, branchId }} enabled={!isOff} view={page.view}>
          <TeethTab
            reading={reading}
            subject={subject}
            rec={rec}
            text={text}
            phone={phone}
            active={active}
            alerts={[]}
            favourites={NONE}
          />
        </InPlans>
      </PatientSex>
      {day !== null && (
        <DayBar
          mouth={live.view.mouth}
          day={day}
          text={text}
          onBack={() => {
            reading.goTo(null);
          }}
        />
      )}
    </div>
  );
}
