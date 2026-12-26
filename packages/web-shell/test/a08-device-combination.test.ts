// Spec A-08 criterion 14, «Offline» (audit PAT-01, third look): the device compares a clinic's own
// combination drug by every substance in it, as the server does (apps/api, allergy-combination), not
// by the one group the clinic filed it under.
import { describe, expect, it } from 'vitest';
import { deviceCheck } from '../src/clinical/prescription/device-check.ts';
import { drugLine } from '../src/clinical/prescription/model.ts';
import { AID } from './a04-support.ts';
import { drug, prescription } from './a08-prescription-support.ts';

const summary = { ...prescription().safety, allergyState: 'recorded', namesOnly: false } as const;
const allergic = (agent: string) => [
  {
    kind: 'allergy' as const,
    severity: 'critical' as const,
    label: agent,
    detail: null,
    source: 'clinic' as const,
    historyItemId: AID(901),
  },
];

describe('a clinic’s own combination on the device', () => {
  it.each([
    [
      'Lansoprazole + Amoxicillin + Clarithromycin',
      'proton-pump-inhibitors',
      { بنسلين: 'match', ماكروليدات: 'match', 'Ferrous sulfate': 'clear' },
    ],
    ['Aspirin + Clopidogrel', 'antiplatelets', { ساليسيلات: 'match', Ibuprofen: 'related' }],
    ['Ibuprofen + Paracetamol', 'paracetamol', { Aspirin: 'related', Naproxen: 'related' }],
    ['Betamethasone + Gentamicin', 'topical-steroids', { أمينوغليكوزيدات: 'match' }],
    // No listed medicine is named after neomycin.
    ['Betamethasone + Neomycin', 'topical-steroids', { أمينوغليكوزيدات: 'unchecked' }],
  ])('%s (%s)', (nameLatin, group, wanted) => {
    const own = drug(AID(902), { source: 'clinic', nameLatin, nameAr: null, group });
    const found = Object.keys(wanted).map((agent) => [
      agent,
      deviceCheck(allergic(agent), summary)(drugLine(own)).state,
    ]);
    expect(Object.fromEntries(found)).toEqual(wanted);
  });
});
