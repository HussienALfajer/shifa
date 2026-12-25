// Pages of this module's lists (slice A-11a-04): a cursor is the last row's time and id and no more, so
// it holds nothing of a patient.
import { z } from 'zod';

export interface PageEnd {
  at: Date;
  id: string;
}

const Written = z.tuple([z.iso.datetime(), z.uuid()]);

export const cursorOf = ({ at, id }: PageEnd): string => `${at.toISOString()}|${id}`;

/** Null for the first page; undefined for a cursor that was never given out. */
export function pageEndOf(cursor: string | undefined): PageEnd | null | undefined {
  if (cursor === undefined) return null;
  const read = Written.safeParse(cursor.split('|'));
  return read.success ? { at: new Date(read.data[0]), id: read.data[1] } : undefined;
}
