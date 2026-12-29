// Slice B-01-05, what is recorded on the teeth on its way to the server (spec B-01a criteria 4, 12,
// 13, 18–20; the B-01 contract's «Waiting to send» and «Conflict» rows), apart from React: shown at
// once by the rules the server has, sent in order and once, kept when no answer comes, and never
// written over what another person recorded on the same tooth meanwhile.
import { describe, expect, it } from 'vitest';
import type { Draft } from '../src/clinical/teeth/command.ts';
import { TeethSaver } from '../src/clinical/teeth/teeth-saver.ts';
import type { TeethAnswer } from '../src/clinical/teeth/teeth-view.ts';
import { must } from './a03-support.ts';
import { VISIT_ID } from './a07-visit-support.ts';
import { adding, idOn, page, standing } from './b01-teeth-page.ts';
import { DENTIST, FakeMouth, HELPER, nextId, OLD_VISIT, recorded } from './b01-teeth-support.ts';

describe('a page that was left', () => {
  it('sends nothing more: the next request could go under another session', async () => {
    const server = recorded();
    let calls = 0;
    const answer = Promise.withResolvers<TeethAnswer>();
    const slow = new TeethSaver({
      visitId: VISIT_ID,
      me: DENTIST,
      send: () => {
        calls += 1;
        return answer.promise;
      },
    });
    const leave = slow.open();
    slow.adopt(server.read());
    slow.write(adding('caries', 26, ['O']));
    slow.write(adding('crown', 27));
    leave();
    answer.resolve({ kind: 'none' });
    expect(await slow.flush()).toBe('failed');
    expect(calls).toBe(1);
    // It stays whole for the device to send, once it is sure whose session it is.
    expect(slow.kept()?.queue).toHaveLength(2);
  });
});

describe('a record', () => {
  it('stands on the page before the answer, and is the server’s after it', async () => {
    const server = recorded();
    const own = page(server);
    own.saver.write(adding('caries', 26, ['O']));
    expect(standing(own)).toContain('26 caries O');
    expect(own.saver.view().state).toMatchObject({ kind: 'sending', count: 1 });
    expect(await own.saver.flush()).toBe('saved');
    expect(server.standing()).toContain('26 caries O');
    expect(standing(own)).toEqual(server.standing().map((s) => s.replace(' planned', '')));
    expect(own.saver.view().state).toMatchObject({ kind: 'saved' });
    expect(own.saver.kept()).toBeNull();
  });

  it('is refused on the page by the server’s own rules, and nothing is sent', async () => {
    const own = page(recorded());
    const no = own.saver.write(adding('filling', 18, ['O']));
    expect(no).toEqual({ refused: { code: 'impossible', reason: 'no_tooth', tooth: 18 } });
    // What it would end is told first, by its records.
    const crown = own.saver.write(adding('crown', 46));
    expect(crown).toMatchObject({ refused: { code: 'would_end' } });
    await own.saver.flush();
    expect(own.sent).toEqual([]);
  });

  it('goes after the one before it on the same tooth, in one request or in two', async () => {
    const server = recorded();
    const own = page(server);
    own.saver.write(adding('filling', 26, ['O']));
    const filling = idOn(own, 'filling', 26);
    own.saver.write({
      kind: 'change',
      recordId: filling,
      said: { detail: 'composite' },
      ends: [],
    });
    own.saver.write(adding('watch', 36));
    expect(await own.saver.flush()).toBe('saved');
    const all = own.sent.flatMap((b) => b.commands);
    expect(all.map((c) => [c.kind, c.after.length])).toEqual([
      ['add', 0],
      ['change', 1],
      ['add', 0],
    ]);
    expect(server.mouth.records.find((r) => r.id === filling)?.values.detail).toBe('composite');
  });

  it('sends at most fifty in one request', async () => {
    const server = new FakeMouth();
    const own = page(server);
    own.net.on = false;
    const ids: string[] = [];
    for (let i = 0; i < 26; i += 1) {
      own.saver.write(adding('watch', 11));
      const id = idOn(own, 'watch', 11);
      ids.push(id);
      own.saver.write({ kind: 'remove', recordId: id, ends: [] });
    }
    own.net.on = true;
    expect(await own.saver.flush()).toBe('saved');
    expect(own.sent.map((b) => b.commands.length)).toEqual([50, 2]);
    expect(server.standing()).toEqual([]);
  });
});

describe('«تراجع»', () => {
  it('takes back the last step, one on several teeth whole, and gives back what it ended', async () => {
    const server = recorded();
    const own = page(server);
    expect(own.saver.view().canUndo).toBe(false);
    own.saver.write({
      ...(adding('watch', 24) as Extract<Draft, { kind: 'add' }>),
      parts: [24, 25].map((tooth) => ({
        recordId: nextId(),
        tooth,
        beside: false,
        area: null,
        role: null,
      })),
    });
    const caries = server.idOf('caries', 46);
    own.saver.write({ ...adding('filling', 46, ['O']), ends: [caries] });
    expect(standing(own)).not.toContain('46 caries O');
    const first = own.saver.undo();
    expect(first).not.toBeNull();
    expect(standing(own)).toContain('46 caries O');
    expect(standing(own)).toContain('24 watch');
    own.saver.undo();
    expect(standing(own)).not.toContain('24 watch');
    expect(standing(own)).not.toContain('25 watch');
    expect(own.saver.view().canUndo).toBe(false);
    expect(own.saver.undo()).toBeNull();
    expect(await own.saver.flush()).toBe('saved');
    expect(server.standing()).toEqual(recorded().standing());
  });
});

describe('without a connection', () => {
  it('goes on, counts what waits, and sends each once in its order when it is back', async () => {
    const server = recorded();
    const own = page(server);
    own.net.on = false;
    own.saver.write(adding('caries', 26, ['O']));
    own.saver.write(adding('watch', 36));
    expect(await own.saver.flush()).toBe('failed');
    expect(own.saver.view().state).toEqual({ kind: 'waiting', count: 2 });
    own.net.on = true;
    own.saver.wake();
    expect(await own.saver.flush()).toBe('saved');
    expect(own.sent.flatMap((b) => b.commands)).toHaveLength(2);
    expect(server.standing()).toEqual(expect.arrayContaining(['26 caries O', '36 watch']));
  });

  it('writes nothing twice when only the answer was lost', async () => {
    const server = recorded();
    const own = page(server);
    own.net.lost = true;
    own.saver.write(adding('caries', 26, ['O']));
    expect(await own.saver.flush()).toBe('failed');
    own.net.lost = false;
    expect(await own.saver.flush()).toBe('saved');
    expect(server.standing().filter((s) => s === '26 caries O')).toHaveLength(1);
    expect(own.sent[0]).toEqual(own.sent[1]);
  });

  it('is given back to the next opening of the visit, as it was made', async () => {
    const server = recorded();
    const first = page(server);
    first.net.on = false;
    first.saver.write(adding('caries', 26, ['O']));
    first.saver.write({
      kind: 'note',
      recordId: nextId(),
      tooth: 26,
      text: 'يراقب',
      ends: [],
    });
    const kept = JSON.parse(JSON.stringify(first.saver.kept())) as NonNullable<
      ReturnType<TeethSaver['kept']>
    >;
    const second = page(server);
    second.saver.restore(kept);
    expect(standing(second)).toContain('26 caries O');
    expect(await second.saver.flush()).toBe('saved');
    expect(server.mouth.notes.at(-1)?.values.text).toBe('يراقب');
  });

  it('is sent without the mouth ever being read', async () => {
    const server = recorded();
    const first = page(server);
    first.net.on = false;
    first.saver.write(adding('caries', 26, ['O']));
    const kept = must(first.saver.kept(), 'what waits');
    const blind = new TeethSaver({
      visitId: VISIT_ID,
      me: DENTIST,
      send: (body) => Promise.resolve({ kind: 'answered', result: server.write(body) }),
    });
    blind.restore(kept);
    expect(await blind.flush()).toBe('saved');
    expect(server.standing()).toContain('26 caries O');
  });
});

describe('two people on one tooth', () => {
  /** Hers is on the server; mine, made on what stood before, is refused. */
  async function clash(theirs: (server: FakeMouth) => unknown, mine: Draft[], as = 'dentist') {
    const server = recorded();
    const own = page(server, DENTIST, as as 'dentist');
    theirs(server);
    for (const draft of mine) own.saver.write(draft);
    own.saver.write(adding('watch', 36));
    expect(await own.saver.flush()).toBe('conflict');
    return { server, own, found: must(own.saver.view().clashes[0], 'a conflict') };
  }
  const here = { visitId: VISIT_ID, by: HELPER };
  const hers = (server: FakeMouth) => server.add('fracture', 47, {}, here);

  it('writes nothing of mine over hers, keeps the other teeth, and shows both', async () => {
    const { server, own, found } = await clash(hers, [adding('caries', 47, ['O'])]);
    expect(found.teeth).toEqual([47]);
    expect(found.by).toEqual([HELPER]);
    expect(standing(own)).toContain('47 fracture');
    expect(standing(own)).not.toContain('47 caries O');
    expect(server.standing()).toContain('36 watch');
    expect(own.saver.view().state).toEqual({ kind: 'conflict', count: 1 });
    expect(own.saver.choices(found)).toEqual({ both: true, mine: true, theirs: 'kept' });
    // Until one is chosen, nothing more goes on that tooth.
    expect(own.saver.write(adding('watch', 47))).toEqual({ held: [47] });
    expect(own.saver.kept()).not.toBeNull();
  });

  it('both: mine is written beside hers, with what was made after it', async () => {
    const filling = adding('filling', 47, ['O']) as Extract<Draft, { kind: 'add' }>;
    const recordId = must(filling.parts[0], 'a part').recordId;
    const { server, own, found } = await clash(hers, [
      filling,
      { kind: 'change', recordId, said: { detail: 'amalgam' }, ends: [] },
    ]);
    own.saver.choose(found, 'both');
    expect(own.saver.view().clashes).toEqual([]);
    expect(await own.saver.flush()).toBe('saved');
    expect(server.standing()).toEqual(expect.arrayContaining(['47 fracture', '47 filling O']));
    expect(server.mouth.records.find((r) => r.id === recordId)?.values.detail).toBe('amalgam');
  });

  it('mine: hers is taken off, and stays to be read', async () => {
    const { server, own, found } = await clash(hers, [adding('caries', 47, ['O'])]);
    own.saver.choose(found, 'mine');
    expect(await own.saver.flush()).toBe('saved');
    expect(server.standing()).toContain('47 caries O');
    expect(server.standing()).not.toContain('47 fracture');
    const off = server.mouth.records.find((r) => r.values.item === 'fracture');
    expect(off?.ended?.how).toBe('undone');
  });

  it('mine, over what another visit recorded: that is ended as wrong, with why', async () => {
    const { server, own, found } = await clash(
      (s) => s.add('fracture', 47, {}, { visitId: OLD_VISIT, by: HELPER }),
      [adding('caries', 47, ['O'])],
    );
    own.saver.choose(found, 'mine');
    expect(await own.saver.flush()).toBe('saved');
    expect(server.mouth.records.find((r) => r.values.item === 'fracture')?.ended?.how).toBe(
      'wrong',
    );
  });

  it('theirs: mine is written and taken off, so it stays to be read', async () => {
    const { server, own, found } = await clash(hers, [adding('caries', 47, ['O'])]);
    own.saver.choose(found, 'theirs');
    expect(await own.saver.flush()).toBe('saved');
    expect(server.standing()).toContain('47 fracture');
    const off = server.mouth.records.find((r) => r.values.item === 'caries' && r.tooth === 47);
    expect(off?.ended?.how).toBe('undone');
  });

  it('mine that cannot stand beside hers: both is not offered, and theirs writes nothing', async () => {
    const { server, own, found } = await clash(
      (s) => s.add('missing', 47, {}, here),
      [adding('caries', 47, ['O'])],
    );
    expect(own.saver.choices(found)).toEqual({ both: false, mine: true, theirs: 'dropped' });
    own.saver.choose(found, 'theirs');
    expect(await own.saver.flush()).toBe('saved');
    expect(own.saver.kept()).toBeNull();
    expect(server.mouth.records.some((r) => r.tooth === 47 && r.values.item === 'caries')).toBe(
      false,
    );
  });

  it('waits for the mouth: a choice before it is read drops neither side', async () => {
    const { server, own } = await clash(hers, [adding('caries', 47, ['O'])]);
    const kept = must(own.saver.kept(), 'what waits');
    const again = new TeethSaver({
      visitId: VISIT_ID,
      me: DENTIST,
      send: () => Promise.resolve({ kind: 'none' }),
    });
    again.restore(kept);
    for (const keep of ['theirs', 'mine', 'both'] as const)
      again.choose(must(again.view().clashes[0], 'a conflict'), keep);
    expect(again.kept()?.clashes).toEqual(kept.clashes);
    // Nor by who may record nothing here any more.
    server.writing = null;
    again.adopt(server.read());
    again.choose(must(again.view().clashes[0], 'a conflict'), 'theirs');
    expect(again.kept()?.clashes).toEqual(kept.clashes);
  });

  it('leaves nothing of the choice to take back after the page was lost', async () => {
    const { server, own, found } = await clash(hers, [adding('caries', 47, ['O'])]);
    own.net.on = false;
    own.saver.choose(found, 'theirs');
    const again = page(server);
    again.net.on = false;
    again.saver.restore(must(own.saver.kept(), 'what waits'));
    expect(again.saver.undo()).toBeNull();
    again.net.on = true;
    expect(await again.saver.flush()).toBe('saved');
    expect(server.standing()).toContain('47 fracture');
    expect(server.standing()).not.toContain('47 caries O');
  });

  it('comes back after the page was lost, with the same two sides', async () => {
    const { server, own } = await clash(hers, [adding('caries', 47, ['O'])]);
    const again = page(server);
    again.saver.restore(must(own.saver.kept(), 'what waits'));
    expect(await again.saver.flush()).toBe('conflict');
    const found = must(again.saver.view().clashes[0], 'a conflict');
    again.saver.choose(found, 'both');
    expect(await again.saver.flush()).toBe('saved');
    expect(server.standing()).toEqual(expect.arrayContaining(['47 fracture', '47 caries O']));
  });
});
