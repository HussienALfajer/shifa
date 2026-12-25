// Spec A-11b criterion 16, OD-297: a leave of the day stops the turns for now. The app reads them as
// stopped, with their place kept; taken back, or at its end, they go on and their patients are told.
import { type InboxItem, InboxList, MyTurn } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  booked,
  DAY,
  evening,
  type OnlineWorld,
  onlineWorld,
  slot,
} from '../online-booking/support.ts';
import { moveTo } from '../queue/support.ts';
import { addException, closure, leave, removeException } from '../scheduling/exception-support.ts';
import { type FakePush, newsRun, reachable, startFakePush } from './push.ts';
import { type App, type AppWorld, ok, withApps } from './support.ts';

let push: FakePush;
let w: OnlineWorld & AppWorld;
beforeAll(async () => {
  push = await startFakePush();
  w = withApps(await onlineWorld(2028_01_08, {}, { whatsapp: push.options }));
}, 180_000);
afterAll(async () => {
  await w.app.app.close();
  await push.close();
});

const turnOf = async (app: App, id: string) =>
  MyTurn.parse(await app.call('GET', `/patient/appointments/${id}/turn`));
const backs = async (app: App): Promise<InboxItem[]> =>
  InboxList.parse(await app.call('GET', '/patient/inbox')).items.filter(
    (i) => i.event === 'turn_back',
  );
const away = (startTime: string, endTime: string) =>
  addException(
    w.app,
    w.owner,
    leave(w.clinic.branchId, w.dentist.membershipId, DAY, { startTime, endTime }),
  );
describe('a queue that stops for now', () => {
  it('stands still with its order, and goes on once it is taken back', async () => {
    const app = await w.phoneApp();
    const token = await reachable(app);
    await moveTo(w, '08:30');
    const mine = await booked(w, app, slot('10:20'));
    await moveTo(w, '10:05');
    const before = await turnOf(app, mine.id);
    expect(before.state).toBe('before_arrival');

    // A closure is of the branch's own day: a leave ends by the clock of Damascus.
    const closed = await addException(w.app, w.owner, closure(w.clinic.branchId, DAY));
    const stopped = await turnOf(app, mine.id);
    expect(stopped).toMatchObject({ state: 'stopped', ahead: before.ahead, expectedAt: null });
    expect(stopped.allowed).not.toContain('alerts');
    await newsRun(w.app);
    expect(await backs(app)).toEqual([]);

    ok(await removeException(w.app, w.owner, closed.id, closed.updatedAt));
    expect((await turnOf(app, mine.id)).state).toBe('before_arrival');
    await newsRun(w.app);
    await newsRun(w.app);
    const [line, ...more] = await backs(app);
    expect(more).toEqual([]);
    expect(line?.target).toEqual({ kind: 'appointment', id: mine.id });
    expect(push.to(token).filter((m) => m.data.event === 'turn_back')).toHaveLength(1);
  });

  it('goes on by itself when the leave ends, by its last end', async () => {
    const app = await w.phoneApp();
    const mine = await booked(w, app, evening());
    await moveTo(w, '17:05');
    await away('17:00', '17:20');
    const stopped = await turnOf(app, mine.id);
    expect(stopped).toMatchObject({ state: 'stopped', yours: 1, ahead: 0, aheadEstimated: true });
    expect(stopped.allowed).toContain('cancel');
    // It lasts longer: what was to be said at 17:20 is not.
    await away('17:20', '17:40');
    await moveTo(w, '17:21');
    await newsRun(w.app);
    expect((await turnOf(app, mine.id)).state).toBe('stopped');
    expect(await backs(app)).toEqual([]);
    await moveTo(w, '17:41');
    await newsRun(w.app);
    expect((await turnOf(app, mine.id)).state).toBe('before_arrival');
    expect(await backs(app)).toMatchObject([{ target: { id: mine.id } }]);
  });
});
