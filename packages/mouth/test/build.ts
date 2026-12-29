// Synthetic mouths for the tests.
import {
  type Item,
  type Role,
  type Status,
  type Surface,
  startingTeeth,
} from '@shifa/dental-chart';
import dental from '@shifa/i18n/locales/ar/dental.json' with { type: 'json' };
import type { Recorded } from '../src/marks.ts';
import type { Say } from '../src/words.ts';

export const adult = startingTeeth('permanent');
export const mixed = startingTeeth('mixed');
export const child = startingTeeth('primary');

const texts: Readonly<Record<string, string>> = dental;
/** Fails on a key that is not there, so that a test sees it. */
export const say: Say = (key, values = {}) => {
  const text = texts[key];
  if (text === undefined) throw new Error(`dental has no ${key}`);
  return text.replace(/\{(\w+)\}/g, (_, name: string) => values[name] ?? '');
};

export const rec = (
  tooth: number | null,
  item: Item,
  status: Status = 'existing',
  surfaces: readonly Surface[] = [],
  role: Role | null = null,
): Recorded => ({
  tooth,
  beside: false,
  ended: null,
  values: { item, status, surfaces, role },
});
