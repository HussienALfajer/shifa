// Mouths for the tests of their paper: written by the chart's own rules, no person's.
import type { MouthCopy, PageData } from '@shifa/contracts';
import { mouthCopy } from '@shifa/dental-chart';
import { Chart } from '@shifa/dental-chart/testing';
import { page } from './fixtures.ts';

/** Everything the drawing can show, on one mouth. */
export function fullMouth(): Chart {
  const c = new Chart()
    .add(18, 'missing')
    .add(17, 'watch')
    .add(16, 'filling', { surfaces: ['M', 'O', 'D'] })
    .caries(14, ['O'])
    .plan(14, 'filling', { surfaces: ['O'] })
    .caries(23, ['B'])
    .add(23, 'filling', { surfaces: ['B'] })
    .caries(23, ['L'])
    .add(11, 'crown')
    .add(28, 'extracted')
    .add(25, 'missing')
    .add(36, 'implant')
    .add(36, 'crown')
    .add(44, 'missing')
    .plan(44, 'implant')
    .caries(46, ['O', 'D'])
    .plan(46, 'root_canal')
    .plan(46, 'crown', { referred: true })
    .add(41, 'root_canal')
    .add(48, 'impacted')
    .plan(48, 'extracted')
    .add(31, 'filling', { beside: true, surfaces: ['B'] });
  c.go(
    c.bridging(
      [
        [24, 'abutment'],
        [25, 'pontic'],
        [26, 'abutment'],
      ],
      'existing',
    ),
  );
  return c.go({
    kind: 'add',
    item: 'scaling',
    said: { status: 'planned' },
    parts: [{ recordId: c.id('wide'), tooth: null, beside: false, area: 'mouth', role: null }],
    groupId: null,
  });
}
/** Every tooth has much to say: more than a page takes. */
export function longMouth(): Chart {
  const c = new Chart();
  for (const n of [11, 12, 13, 14, 15, 16, 17, 21, 22, 23, 24, 25, 26, 27]) {
    for (const tooth of [n, n + 20]) {
      c.caries(tooth, ['M', 'O', 'D', 'B'])
        .add(tooth, 'fracture')
        .add(tooth, 'mobility')
        .add(tooth, 'periapical_lesion')
        .plan(tooth, 'extracted', { referred: true });
    }
  }
  return c;
}

const copyOf = (c: Chart, to: MouthCopy['to']): MouthCopy => {
  const copy = mouthCopy(c.mouth, {
    takenOn: '2026-12-28',
    doctorName: page().doctor.name,
    clinicName: page().clinic.name,
    to,
  });
  // As the server freezes it.
  return JSON.parse(JSON.stringify(copy)) as MouthCopy;
};
export const mouthPage = (
  c: Chart,
  extra: Partial<PageData> = {},
  to: MouthCopy['to'] = 'self',
): PageData =>
  page(
    {
      kind: 'dental_chart',
      number: '2026-000007',
      content: { lines: [], advice: null },
      mouth: copyOf(c, to),
      issuedOn: '2026-12-28',
      ...extra,
    },
    { paper: 'a4' },
  );
