'use client';
// Where a link into the booking leads (slice A-11a-05): what it chose, or what was kept on this device.
import type { NextFree } from '@shifa/contracts';
import { readBookLink } from '../lib/links.ts';
import { newId } from './call.ts';
import { type Draft, newDraft, type Pick, readDraft } from './draft.ts';
import type { Shop } from './shop.ts';

export const pickOf = (next: NextFree): Pick | null => {
  if (next.kind === 'slot' && next.startsAt !== undefined) return { startsAt: next.startsAt };
  const { date, shiftId } = next;
  if (next.kind !== 'queue' || date === undefined || shiftId === undefined) return null;
  return { date, shiftId };
};

/** Where a link leads: the kept draft of the same link, or a new one with the names typed before. */
export function beginning(shop: Shop, search: string): Draft {
  const place = `${shop.doctor.slug}/${shop.branch.slug}`;
  const kept = readDraft();
  if (kept?.place === place && kept.link === search) return kept;
  const { type, at, queue } = readBookLink(search);
  const only = shop.types.length === 1 ? shop.types[0]?.id : undefined;
  const { who, phone } = kept ?? newDraft({ place, link: search, id: '' });
  return {
    // Sent and not answered: its id goes on until it is known whether it was booked.
    ...newDraft({ place, link: search, id: kept?.sent ? kept.id : newId() }),
    sent: kept?.sent ?? false,
    who,
    phone,
    typeId: shop.types.find((t) => t.id === type)?.id ?? only ?? null,
    pick: at === undefined ? (queue ?? null) : { startsAt: at },
  };
}
