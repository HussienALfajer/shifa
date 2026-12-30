// The teeth in an open visit: what is recorded on them, what of them is read, and whose they are.
import { useState } from 'react';
import { useIsPhone } from '../../auth/media.ts';
import type { Visit } from '../data.ts';
import { useFavourites } from '../teeth/data.ts';
import type { ReadSubject } from '../teeth/reading-over.tsx';
import { useDentalText } from '../teeth/text.ts';
import { useReading } from '../teeth/use-reading.ts';
import { useRecording } from '../teeth/use-recording.ts';
import { useVisitTeeth, type VisitTeeth } from '../teeth/use-teeth.ts';

export type VisitTab = 'note' | 'teeth' | 'plans';

/** Everything recorded on the teeth of this visit, whichever tab is open. */
export function useTeethOf({
  tenantId,
  visit,
  tab,
  during,
  made,
  charged,
}: {
  tenantId: string;
  visit: Visit;
  tab: VisitTab;
  during: <T>(write: () => Promise<T>) => Promise<T>;
  made: (version: number) => void;
  /** Its account has another line, or one less. */
  charged: () => void;
}) {
  const text = useDentalText();
  const phone = useIsPhone();
  const active = tab === 'teeth';
  const records = visit.teeth === 'record';
  // Each reading of the mouth is audited: it is read once somebody looks at it.
  const [opened, setOpened] = useState(active);
  if (active && !opened) setOpened(true);
  const teeth: VisitTeeth = useVisitTeeth({ tenantId, visit, opened, during, made, charged });
  const reading = useReading(teeth);
  // An old day is only read; the visit's bar, its note and signing go on with the mouth of today.
  const writes = records && reading.day === null;
  const rec = useRecording({ page: reading.page, writes, text, phone, active });
  // An assistant records with those everybody starts from.
  const favourites = useFavourites(tenantId, records && opened && visit.own);
  return { text, phone, active, records, teeth, reading, rec, favourites };
}

export const subjectOf = ({
  tenantId,
  visit,
  online,
  onChanged,
}: {
  tenantId: string;
  visit: Visit;
  online: boolean;
  onChanged: () => void;
}): ReadSubject => ({
  tenantId,
  patientId: visit.patient.id,
  name: visit.patient.displayName,
  sex: visit.patient.sex,
  branchId: visit.branchId,
  visitId: visit.id,
  zone: visit.timeZone,
  online,
  adds: visit.allowed.includes('attach'),
  onChanged,
});
