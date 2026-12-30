// Slice B-02-08, the money of what is done on the teeth on its way to the server (spec B-02b criteria
// 1, 2, 6–8, 11), apart from React: asked about where a question can be shown, answered under the same
// command, never asked about when it was made without a connection, and told as the server said it.
import { describe, expect, it } from 'vitest';
import { must } from './a03-support.ts';
import { idOn, type Page, page, standing } from './b01-teeth-page.ts';
import { type FakeMouth, recorded } from './b01-teeth-support.ts';
import { ADDED, fits } from './b02-charging-support.ts';

const done = (own: Page) =>
  own.saver.write({
    ...{ kind: 'mark_done', recordId: idOn(own, 'root_canal', 46), doneOn: null, ends: [] },
  });
const noting = (tooth: number, text: string) =>
  ({ kind: 'note', recordId: crypto.randomUUID(), tooth, text, ends: [] }) as const;
const commands = (own: Page) => own.sent.flatMap((b) => b.commands);
const statusOf = (server: FakeMouth, item: string) =>
  server.mouth.records.find((r) => r.values.item === item)?.values.status;
/** A mouth whose canal fits two treatments of the price list. */
function asking() {
  const server = recorded();
  server.charging = {
    asks: (c) => (c.charges === undefined ? fits : null),
    charges: (c) => (c.kind === 'mark_done' ? [ADDED] : []),
  };
  return server;
}

describe('work that nothing names a charge for', () => {
  it('waits for the answer, and goes again under its own id with it', async () => {
    const server = asking();
    const own = page(server);
    done(own);
    expect(await own.saver.flush()).toBe('failed');
    const [asked] = own.saver.view().asks;
    expect(asked).toMatchObject({ treatments: fits, teeth: [46], again: false });
    // Shown on the page, kept for the device, and on no server yet.
    expect(own.saver.kept()?.queue).toHaveLength(1);
    expect(statusOf(server, 'root_canal')).toBe('planned');
    own.saver.answer(must(asked, 'a question').commandId, [{ serviceId: fits[0].serviceId }]);
    expect(await own.saver.flush()).toBe('saved');
    const [first, second] = commands(own);
    expect(second?.commandId).toBe(first?.commandId);
    expect([first?.ask, first?.charges]).toEqual([true, undefined]);
    expect(second?.charges).toEqual([{ serviceId: fits[0].serviceId }]);
    expect(statusOf(server, 'root_canal')).toBe('done_here');
    expect(own.saver.view().asks).toEqual([]);
    expect(own.saver.view().charged.get(first?.commandId ?? '')?.charges).toEqual([ADDED]);
    expect(own.net.charged).toBe(1);
  });

  it('is not recorded when the question is left, and «تراجع» does not know it', async () => {
    const server = asking();
    const own = page(server);
    done(own);
    await own.saver.flush();
    own.saver.answer(must(own.saver.view().asks[0], 'a question').commandId, null);
    expect(await own.saver.flush()).toBe('saved');
    expect(statusOf(server, 'root_canal')).toBe('planned');
    expect(own.saver.view().canUndo).toBe(false);
    expect(own.saver.unsaved).toBe(false);
    // The same press again is another command.
    done(own);
    await own.saver.flush();
    expect(new Set(commands(own).map((c) => c.commandId)).size).toBe(2);
  });

  it('holds what was done after it, and what was done before it is saved', async () => {
    const server = asking();
    const own = page(server);
    own.net.on = false;
    own.saver.write(noting(11, 'أ'));
    done(own);
    own.saver.write(noting(46, 'ب'));
    own.net.on = true;
    expect(await own.saver.flush()).toBe('failed');
    expect(own.saver.kept()?.queue).toHaveLength(2);
    const asked = must(own.saver.view().asks[0], 'a question');
    const before = own.sent.length;
    // Nothing goes round and round while the dentist reads.
    expect(await own.saver.flush()).toBe('failed');
    expect(own.sent).toHaveLength(before);
    own.saver.answer(asked.commandId, [{ free: true }]);
    expect(await own.saver.flush()).toBe('saved');
  });

  it('is asked again when what was chosen is not to be had any more', async () => {
    const server = asking();
    server.charging = {
      asks: (c) => (c.charges?.some((one) => one.free) ? null : fits),
      charges: () => [ADDED],
    };
    const own = page(server);
    done(own);
    await own.saver.flush();
    const { commandId } = must(own.saver.view().asks[0], 'a question');
    own.saver.answer(commandId, [{ serviceId: fits[0].serviceId }]);
    await own.saver.flush();
    expect(own.saver.view().asks[0]).toMatchObject({ commandId, again: true });
  });

  it('sends the same answer again after a lost one, and is charged once', async () => {
    const server = asking();
    const own = page(server);
    done(own);
    await own.saver.flush();
    const { commandId } = must(own.saver.view().asks[0], 'a question');
    own.net.lost = true;
    own.saver.answer(commandId, [{ serviceId: fits[0].serviceId }]);
    expect(await own.saver.flush()).toBe('failed');
    own.net.lost = false;
    expect(await own.saver.flush()).toBe('saved');
    const sent = commands(own).slice(1);
    expect(sent.length).toBeGreaterThan(1);
    for (const again of sent) expect(again).toEqual(sent[0]);
    expect(own.net.charged).toBe(1);
  });
});

describe('work done where no question can be shown', () => {
  it('without a connection is never asked about, then or later', async () => {
    const server = asking();
    const own = page(server);
    own.net.on = false;
    own.net.asks = false;
    done(own);
    await own.saver.flush();
    expect(own.saver.view().works.size).toBe(1);
    own.net.on = true;
    own.net.asks = true;
    expect(await own.saver.flush()).toBe('saved');
    expect(commands(own).map((c) => c.ask)).toEqual([undefined]);
    expect(statusOf(server, 'root_canal')).toBe('done_here');
  });

  it('nor when the device gives it back to another opening of the page', async () => {
    const server = asking();
    const first = page(server);
    done(first);
    await first.saver.flush();
    const kept = must(first.saver.kept(), 'what waits');
    const second = page(server);
    second.saver.restore(structuredClone(kept));
    expect(await second.saver.flush()).toBe('saved');
    expect(commands(second).map((c) => c.ask)).toEqual([undefined]);
    expect(standing(second)).toContain('46 root_canal');
  });

  it('keeps an answer that was given with it', async () => {
    const server = asking();
    const own = page(server);
    done(own);
    await own.saver.flush();
    own.net.on = false;
    own.saver.answer(must(own.saver.view().asks[0], 'a question').commandId, [{ free: true }]);
    await own.saver.flush();
    const kept = must(own.saver.kept(), 'what waits');
    const later = page(server);
    later.saver.restore(structuredClone(kept));
    expect(await later.saver.flush()).toBe('saved');
    expect(commands(later)[0]).toMatchObject({ charges: [{ free: true }] });
  });
});

it('asks nothing of what is no work: a plan, a finding, a note', async () => {
  const own = page(asking());
  own.saver.write({
    kind: 'add',
    item: 'crown',
    said: { status: 'planned' },
    parts: [{ recordId: crypto.randomUUID(), tooth: 26, beside: false, area: null, role: null }],
    groupId: null,
    ends: [],
  });
  expect(await own.saver.flush()).toBe('saved');
  expect(commands(own)[0]).not.toHaveProperty('ask');
});

describe('work whose consent is not in order', () => {
  /** Nothing is signed for what is done, and `also` what it can be charged as. */
  const unsigned = (also = false) => {
    const server = recorded();
    server.charging = {
      asks: (c) => (also && c.charges === undefined ? fits : null),
      charges: () => [],
      stands: (c) => (c.kind === 'mark_done' ? { word: 'none', on: null } : null),
    };
    return server;
  };

  it('waits for the answer, and goes again under its own id with it', async () => {
    const server = unsigned();
    const own = page(server);
    done(own);
    expect(await own.saver.flush()).toBe('failed');
    const [asked] = own.saver.view().asks;
    expect(asked).toMatchObject({ consent: { word: 'none', on: null }, treatments: [] });
    expect(statusOf(server, 'root_canal')).toBe('planned');
    own.saver.answer(must(asked, 'a question').commandId, [], true);
    expect(await own.saver.flush()).toBe('saved');
    const [first, second] = commands(own);
    expect(second?.commandId).toBe(first?.commandId);
    expect([first?.consentAnswer, second?.consentAnswer]).toEqual([undefined, 'went_on']);
    // Nothing was asked of its charge, so nothing is said of it.
    expect(second?.charges).toBeUndefined();
    expect(statusOf(server, 'root_canal')).toBe('done_here');
    expect(own.saver.view().refusals).toEqual([]);
  });

  it('is asked together with its charge, and both answers go in one command', async () => {
    const server = unsigned(true);
    const own = page(server);
    done(own);
    await own.saver.flush();
    const asked = must(own.saver.view().asks[0], 'a question');
    expect(asked).toMatchObject({ consent: { word: 'none' }, treatments: fits });
    own.saver.answer(asked.commandId, [{ serviceId: fits[0].serviceId }], true);
    expect(await own.saver.flush()).toBe('saved');
    expect(commands(own)).toHaveLength(2);
    expect(commands(own).at(-1)).toMatchObject({
      charges: [{ serviceId: fits[0].serviceId }],
      consentAnswer: 'went_on',
    });
  });

  it('is not recorded when the question is left', async () => {
    const server = unsigned();
    const own = page(server);
    done(own);
    await own.saver.flush();
    own.saver.answer(must(own.saver.view().asks[0], 'a question').commandId, null);
    expect(await own.saver.flush()).toBe('saved');
    expect(statusOf(server, 'root_canal')).toBe('planned');
  });

  it('made without a connection it goes with its answer, and is not asked about again', async () => {
    const server = unsigned();
    const own = page(server);
    own.net.on = false;
    own.net.asks = false;
    own.saver.write(
      { ...{ kind: 'mark_done', recordId: idOn(own, 'root_canal', 46), doneOn: null, ends: [] } },
      true,
    );
    await own.saver.flush();
    own.net.on = true;
    expect(await own.saver.flush()).toBe('saved');
    const last = commands(own).at(-1);
    expect([last?.ask, last?.consentAnswer]).toEqual([undefined, 'went_on']);
    expect(statusOf(server, 'root_canal')).toBe('done_here');
  });
});

describe('work taken back before its question came', () => {
  const planned = (own: Page) =>
    own.saver.write({
      ...{
        kind: 'add',
        item: 'filling',
        said: { status: 'planned', surfaces: ['O'] },
        groupId: null,
        ends: [],
      },
      parts: [{ recordId: crypto.randomUUID(), tooth: 26, beside: false, area: null, role: null }],
    });
  it('is not asked about, and what was planned in this visit stays', async () => {
    const server = asking();
    const own = page(server);
    planned(own);
    expect(await own.saver.flush()).toBe('saved');
    own.saver.write({
      ...{ kind: 'mark_done', recordId: idOn(own, 'filling', 26), doneOn: null, ends: [] },
    });
    // The first request is on its way.
    expect(own.saver.undo()).toMatchObject({ undone: expect.anything() as unknown });
    expect(await own.saver.flush()).toBe('saved');
    expect(own.saver.view().asks).toEqual([]);
    const [filling] = server.mouth.records.filter(
      (r) => r.tooth === 26 && r.values.item === 'filling',
    );
    expect(filling).toMatchObject({ ended: null, values: { status: 'planned' } });
    expect(commands(own).map((c) => c.kind)).toEqual(['add', 'mark_done']);
    expect(own.saver.view().refusals).toEqual([]);
    // The planning is the last step again.
    own.saver.undo();
    expect(await own.saver.flush()).toBe('saved');
    expect(own.saver.view().canUndo).toBe(false);
  });

  it('nor is what was said of it since, once the question is left', async () => {
    const server = asking();
    const own = page(server);
    const recordId = crypto.randomUUID();
    own.saver.write({
      ...{ kind: 'add', item: 'veneer', said: { status: 'done_here' }, groupId: null, ends: [] },
      parts: [{ recordId, tooth: 11, beside: false, area: null, role: null }],
    });
    own.saver.write({ kind: 'change', recordId, said: { detail: 'porcelain' }, ends: [] });
    await own.saver.flush();
    own.saver.answer(must(own.saver.view().asks[0], 'a question').commandId, null);
    expect(await own.saver.flush()).toBe('saved');
    expect(own.saver.view().refusals).toEqual([]);
    expect(own.saver.view().canUndo).toBe(false);
    expect(statusOf(server, 'veneer')).toBeUndefined();
  });
});

it('asks about work that is corrected too: another material may be another treatment', async () => {
  const server = asking();
  const own = page(server);
  const recordId = crypto.randomUUID();
  own.saver.write({
    ...{ kind: 'add', item: 'veneer', said: { status: 'done_here' }, groupId: null, ends: [] },
    parts: [{ recordId, tooth: 11, beside: false, area: null, role: null }],
  });
  await own.saver.flush();
  own.saver.answer(must(own.saver.view().asks[0], 'a question').commandId, [{ free: true }]);
  await own.saver.flush();
  own.saver.write({ kind: 'change', recordId, said: { detail: 'porcelain' }, ends: [] });
  await own.saver.flush();
  expect(commands(own).at(-1)).toMatchObject({ kind: 'change', ask: true });
});
