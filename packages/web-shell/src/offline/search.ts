// Today's search offline (slice A-05-13; plan step 9; contract row «Search today's patients»): the
// same answer as `POST /queue/search`, read from the device's store, so «حضر» from a result works
// offline and the search text never leaves the device. A name matches when each word typed starts
// a word of the name (Arabic folded); four or more digits match the phone's last digits; a file
// number matches whole. Each result carries its doctor and whether it may arrive now.
import type { Schemas } from '@shifa/api-client-ts';
import { foldArabic } from '@shifa/ui';
import type { QueueResult } from '../queue/data.ts';
import type { LocalDay } from './local-day.ts';

type SearchResult = Schemas['QueueSearchResult'];

const PHONE_DIGITS_MIN = 4;
const MAX = 20;

const words = (value: string) =>
  foldArabic(value)
    .split(/\s+/)
    .filter((w) => w !== '');

export function searchLocal(local: LocalDay, text: string): QueueResult<SearchResult> {
  const term = text.trim();
  const digits = /^\d+$/.test(term) ? term : null;
  const asked = words(term);
  const doctors = new Map(local.day.cards.map((c) => [c.queueId, c.doctor]));
  const items: SearchResult['items'] = [];
  for (const { entry, queueId } of local.entries.values()) {
    const doctor = queueId ? doctors.get(queueId) : undefined;
    if (!doctor || entry.status === 'cancelled') continue;
    const chart = local.patients.get(entry.patient.id);
    const found = digits
      ? String(entry.patient.fileNumber) === digits ||
        (digits.length >= PHONE_DIGITS_MIN && (chart?.contactPhone.endsWith(digits) ?? false))
      : asked.every((w) => words(entry.patient.displayName).some((n) => n.startsWith(w)));
    if (!found) continue;
    const arrive =
      entry.status === 'booked' || entry.status === 'confirmed' || entry.status === 'no_show';
    items.push({ ...entry, doctor, phoneMasked: null, actions: { arrive } });
    if (items.length >= MAX) break;
  }
  return { kind: 'ok', value: { items } };
}
