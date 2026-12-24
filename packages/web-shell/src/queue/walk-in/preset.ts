// The patient of «مراجع بدون موعد» when the URL names a chart (slice A-05-16; split from the board
// in A-10-04): from the device's store, else from the day's cards; the chart itself is not read.
import type { BookPatient } from '../../appointments/book/book-appointment.tsx';
import type { LocalDay } from '../../offline/local-day.ts';
import type { QueueToday } from '../data.ts';

export function presetOf(id: string, local: LocalDay | null, day: QueueToday): BookPatient | null {
  const kept = local?.patients.get(id);
  if (kept) {
    return {
      id,
      displayName: kept.displayName,
      fileNumber: kept.fileNumber,
      noShowCount: kept.noShowCount,
    };
  }
  for (const card of day.cards) {
    for (const e of [card.inRoom, ...card.waiting, ...card.notArrived, ...card.exits]) {
      if (e?.patient.id === id) {
        const p = e.patient;
        return {
          id,
          displayName: p.displayName,
          fileNumber: p.fileNumber,
          noShowCount: p.noShowCount,
        };
      }
    }
  }
  return null;
}
