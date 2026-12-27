// Invented findings for the drawings; no real patient.
import type { Finding } from './model.ts';

export const boneFindings = (): Finding[] => [
  {
    id: 1,
    region: 'knee',
    side: 'left',
    pressed: 'left',
    signs: ['swelling'],
    pain: { kind: 'sharp', intensity: 7, radiates: false, to: undefined },
  },
  {
    id: 2,
    region: 'lumbar',
    side: 'midline',
    pressed: 'midline',
    signs: [],
    pain: { kind: 'ache', intensity: 5, radiates: true, to: { region: 'leg', side: 'right' } },
  },
  {
    id: 3,
    region: 'hand-4-pip',
    side: 'right',
    pressed: 'right',
    signs: ['tenderness'],
    pain: undefined,
  },
];
