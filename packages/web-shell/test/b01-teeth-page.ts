// A page of a visit that records on teeth, apart from React (slice B-01-05), for the tests of its saver.
import type { Schemas } from '@shifa/api-client-ts';
import type { Item, Surface } from '@shifa/dental-chart';
import { afterEach } from 'vitest';
import type { Draft } from '../src/clinical/teeth/command.ts';
import { TeethSaver } from '../src/clinical/teeth/teeth-saver.ts';
import type { TeethAnswer } from '../src/clinical/teeth/teeth-view.ts';
import { must } from './a03-support.ts';
import { VISIT_ID } from './a07-visit-support.ts';
import { DENTIST, type FakeMouth, nextId } from './b01-teeth-support.ts';

export const closers: (() => void)[] = [];
afterEach(() => {
  for (const close of closers.splice(0)) close();
});

/** A page of the visit: `net.on` false is a cut connection; `lost`: written, the answer lost. */
export function page(server: FakeMouth, by = DENTIST, as: 'dentist' | 'assistant' = 'dentist') {
  const net = { on: true, lost: false, asks: true, charged: 0 };
  const sent: Schemas['WriteTeethRequest'][] = [];
  const saver = new TeethSaver({
    visitId: VISIT_ID,
    me: by,
    asks: () => net.asks,
    onCharged: () => {
      net.charged += 1;
    },
    send: (body): Promise<TeethAnswer> => {
      if (!net.on) return Promise.resolve({ kind: 'none' });
      sent.push(body);
      const result = server.write(structuredClone(body), by, as);
      return Promise.resolve(net.lost ? { kind: 'none' } : { kind: 'answered', result });
    },
  });
  closers.push(saver.open());
  saver.adopt(server.read());
  return { saver, net, sent };
}
export type Page = ReturnType<typeof page>;

export const adding = (item: Item, tooth: number, surfaces: Surface[] = [], said = {}): Draft => ({
  kind: 'add',
  item,
  said: { ...(surfaces.length > 0 ? { surfaces } : {}), ...said },
  parts: [{ recordId: nextId(), tooth, beside: false, area: null, role: null }],
  groupId: null,
  ends: [],
});
/** What stands on the page, as the server says it. */
export const standing = ({ saver }: Page) =>
  must(saver.view().mouth, 'the mouth')
    .records.filter((r) => r.ended === null)
    .map(({ tooth, values: v }) => `${String(tooth)} ${v.item} ${v.surfaces.join('')}`.trim());
export const idOn = ({ saver }: Page, item: Item, tooth: number) =>
  must(
    must(saver.view().mouth, 'the mouth').records.find(
      (r) => r.values.item === item && r.tooth === tooth && r.ended === null,
    ),
    item,
  ).id;
