// What the server made of the mouth for the patient and for the paper (slices B-01-06 and B-01-07).
// Synthetic names only.
import type { Schemas } from '@shifa/api-client-ts';

const NO_MARKS: Schemas['ToothMarks'] = {
  caries: [],
  fill: [],
  planFill: [],
  crown: false,
  crownPlan: false,
  canal: false,
  canalPlan: false,
  implant: false,
  implantPlan: false,
  pontic: false,
  bridge: null,
  gone: null,
  out: false,
};
const kinds = { found: 'found', has: 'has', plan: 'plan' } as const;
const none = { beside: false, marks: NO_MARKS, kinds, dot: null, found: [], has: [], plan: [] };
export const COPY: Schemas['MouthCopy'] = {
  takenOn: '2026-12-03',
  doctorName: 'د. سمر العلي',
  clinicName: 'عيادة تجربة',
  to: 'self',
  teeth: [
    { ...none, tooth: 11, place: 'سن أمامي فوق، يمينك', words: '' },
    {
      ...none,
      tooth: 46,
      place: 'ضرس تحت، يمينك',
      marks: { ...NO_MARKS, caries: ['O'], crownPlan: true },
      found: ['نخر (تسوّس) على وجه المضغ'],
      plan: ['تاج'],
      words: 'هنا نخر في السن. نضع له تاجًا.',
    },
    { ...none, tooth: 36, place: 'ضرس تحت، يسارك', has: ['حشوة'], words: 'عليه حشوة.' },
  ],
  whole: [{ text: 'إزالة القلح والتلميع', kind: 'plan' }],
};
