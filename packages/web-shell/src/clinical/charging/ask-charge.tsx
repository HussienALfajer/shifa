// The question of what is charged, over the open visit: one at a time, the first that waits (slice
// B-02-08; `question.tsx`).
import type { Visit } from '../data.ts';
import type { TeethPage } from '../teeth/use-teeth.ts';
import { ChargeQuestion } from './question.tsx';
import { useChargingText } from './words.ts';

export function AskCharge({
  visit,
  teeth,
  onTaken,
}: {
  visit: Visit;
  teeth: TeethPage;
  /** It is not recorded after all: said at the teeth. */
  onTaken: (words: string) => void;
}) {
  const text = useChargingText();
  const [asked] = teeth.view.asks;
  if (asked === undefined) return null;
  return (
    <ChargeQuestion
      key={asked.commandId + String(asked.again)}
      asked={asked}
      patient={visit.patient}
      branchId={visit.branchId}
      onAnswer={(charges) => {
        teeth.saver.answer(asked.commandId, charges);
        if (charges === null) onTaken(text('nothingRecorded'));
      }}
    />
  );
}
