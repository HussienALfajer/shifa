// Pages of the messaging lists (slice A-09-04): a cursor is the last row's time and id, no more, so
// it holds nothing of a patient. A page asked with something else answers 400.
import { z } from 'zod';
import { RequestValidationError } from '../../platform/contract/index.ts';

export interface Place {
  at: Date;
  id: string;
}

const Written = z.tuple([z.iso.datetime(), z.uuid()]);

export const cursorOf = ({ at, id }: Place): string => `${at.toISOString()}|${id}`;

export function placeAt(cursor: string | undefined): Place | null {
  if (cursor === undefined) return null;
  const read = Written.safeParse(cursor.split('|'));
  if (!read.success) {
    throw new RequestValidationError([{ path: 'query.cursor', code: 'invalid_format' }]);
  }
  return { at: new Date(read.data[0]), id: read.data[1] };
}

/** Of `rows`, already sorted by time and id (`desc`: newest first), those behind the cursor. */
export function pageOf<T>(
  rows: readonly T[],
  of: { place: (row: T) => Place; after: Place | null; size: number; desc?: boolean },
): { items: T[]; nextCursor: string | null } {
  const { place, after, size, desc = false } = of;
  const behind =
    after === null
      ? rows
      : rows.filter((row) => {
          const order = compare(place(row), after);
          return desc ? order < 0 : order > 0;
        });
  const items = behind.slice(0, size);
  const last = items.at(-1);
  const more = behind.length > items.length && last !== undefined;
  return { items, nextCursor: more ? cursorOf(place(last)) : null };
}

/** Time, then id. */
export const compare = (a: Place, b: Place): number =>
  a.at.getTime() - b.at.getTime() || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
