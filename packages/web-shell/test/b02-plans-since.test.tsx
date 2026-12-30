// Slice B-02-03 (spec B-02a criterion 4; the audit of B-02): when the plans are read again because the
// teeth say something else since they were read.
import { afterEach, expect, it, vi } from 'vitest';
import { must } from './a03-support.ts';
import { closePage } from './a05d-support.ts';
import { callsTo, VISIT_ID } from './a07-visit-support.ts';
import { CANAL, openPlans, PLANS_API, plansOn, press, row, withPlan } from './b02-plans-support.ts';
import { flush } from './render.tsx';

afterEach(closePage);

const planned = { status: 'planned' as const };

/** The page is left for longer than a minute and opened again: the teeth are read once more. */
async function awayAndBack(): Promise<void> {
  const state = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  document.dispatchEvent(new Event('visibilitychange'));
  const later = Date.now() + 120_000;
  const now = vi.spyOn(Date, 'now').mockReturnValue(later);
  state.mockReturnValue('visible');
  document.dispatchEvent(new Event('visibilitychange'));
  await flush(150);
  now.mockRestore();
  state.mockRestore();
}

it('what is done elsewhere is no reason to read the plans again', async () => {
  const server = withPlan(plansOn());
  server.mouth.add('root_canal', 16, { ...planned, referred: true });
  const api = await openPlans(server);
  await press('أضف علاجًا');
  expect(callsTo(api, `GET ${PLANS_API}`)).toBe(1);
});

it('what was done on the teeth since is read again, though the same records stand', async () => {
  const server = withPlan(plansOn())
    .offered()
    .answered({ [CANAL.name]: 'yes' });
  const api = await openPlans(server);
  expect(callsTo(api, `GET ${PLANS_API}`)).toBe(1);
  // By a colleague of the same visit.
  const { recordIds } = must(
    server.view(server.first).items.find((i) => i.name === CANAL.name),
    'the canal',
  );
  const recordId = must(recordIds[0], 'its record');
  server.mouth.put({ kind: 'mark_done', recordId, tooth: 46 }, { visitId: VISIT_ID });
  server.done(CANAL.name);
  await awayAndBack();
  expect(callsTo(api, `GET ${PLANS_API}`)).toBe(2);
  expect(row(CANAL.name).dataset['state']).toBe('done');
  // Taken back: the plan waits for it again.
  server.mouth.put({ kind: 'undo', recordId, tooth: 46 }, { visitId: VISIT_ID });
  const kept = must(
    server.first.items.find((i) => i.line.name === CANAL.name),
    'the canal as it is kept',
  );
  kept.doneOn = null;
  await awayAndBack();
  expect(callsTo(api, `GET ${PLANS_API}`)).toBe(3);
  expect(row(CANAL.name).dataset['state']).toBe('accepted');
});
