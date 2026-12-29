// The mouths the patient app is tested on (apps/patient-app/test/support/generated/): written by the same
// code as the copy a patient is sent, so that the app's tests read the words a patient reads.
// After a change of the words: `vitest run test/app-copies.test.ts -u`, then the app's tests.
import { expect, it } from 'vitest';
import { type Listener, mouthCopy } from '../src/index.ts';
import { Chart } from './chart.ts';

const written = async (name: string, c: Chart, to: Listener) => {
  const head = {
    takenOn: '2026-12-16',
    doctorName: 'د. سامر حداد',
    clinicName: 'مجمع النجار الطبي',
  };
  const copy = `${JSON.stringify(mouthCopy(c.mouth, { ...head, to }), null, 1)}\n`;
  await expect(copy).toMatchFileSnapshot(
    `../../../apps/patient-app/test/support/generated/mouth-${name}.json`,
  );
};

it('an adult, with every mark of the legend', async () => {
  const c = new Chart()
    .add(18, 'missing')
    .add(28, 'missing')
    .add(17, 'watch')
    .add(16, 'filling', { surfaces: ['M', 'O', 'D'] })
    .caries(14, ['D'])
    .plan(14, 'filling', { surfaces: ['O', 'D'], referred: true })
    .add(11, 'crown')
    .add(11, 'filling', { beside: true, surfaces: ['B'] })
    .caries(23, ['B'])
    .add(25, 'extracted')
    .add(48, 'impacted')
    .plan(48, 'extracted')
    .caries(46)
    .add(46, 'periapical_lesion')
    .plan(46, 'root_canal')
    .plan(46, 'crown')
    .add(44, 'missing')
    .plan(44, 'implant')
    .add(36, 'root_canal')
    .add(36, 'crown');
  const units = [
    [24, 'abutment'],
    [25, 'pontic'],
    [26, 'abutment'],
  ] as const;
  c.go(c.bridging(units, 'existing')).go({
    kind: 'add',
    item: 'scaling',
    said: { status: 'planned' },
    parts: [{ recordId: c.id('scaling'), tooth: null, beside: false, area: 'mouth', role: null }],
    groupId: null,
  });
  await written('adult', c, 'self');
});

it('a girl of eight, for her mother', async () => {
  const c = new Chart(8)
    .add(54, 'filling', { surfaces: ['O'] })
    .caries(85, ['O', 'D'])
    .caries(74, ['O', 'M'])
    .plan(74, 'extracted', { reason: 'unrestorable_caries' })
    .add(36, 'sealant');
  await written('child', c, 'daughter');
});

it('treated before, and nothing to do now', async () => {
  await written('calm', new Chart().add(36, 'crown'), 'self');
});

it('nothing recorded', async () => {
  await written('empty', new Chart(), 'self');
});
