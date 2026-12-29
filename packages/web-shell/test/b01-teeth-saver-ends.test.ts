// Slice B-01-05, the rest of what is recorded on the teeth apart from React: what the device gives
// back, what the server takes no more, and a newer read. The first half is b01-teeth-saver.test.ts.
import { describe, expect, it } from 'vitest';
import { TeethSaver } from '../src/clinical/teeth/teeth-saver.ts';
import { must } from './a03-support.ts';
import { VISIT_ID } from './a07-visit-support.ts';
import { adding, closers, page, standing } from './b01-teeth-page.ts';
import { DENTIST, HELPER, nextId, recorded } from './b01-teeth-support.ts';

describe('what the device gives back', () => {
  it('has the step to take back that is the last one still standing', async () => {
    const server = recorded();
    const first = page(server);
    first.net.on = false;
    first.saver.write(adding('caries', 26, ['O']));
    first.saver.write(adding('crown', 27));
    first.saver.undo();
    const again = page(server);
    again.net.on = false;
    again.saver.restore(must(first.saver.kept(), 'what waits'));
    // Neither «تراجع» nor the crown it took back: the caries before them.
    expect(again.saver.undo()).toMatchObject({ undone: { teeth: [26] } });
    expect(again.saver.view().canUndo).toBe(false);
    again.net.on = true;
    expect(await again.saver.flush()).toBe('saved');
    expect(server.standing()).toEqual(recorded().standing());
  });

  it('is shown when it was sent before the mouth came, which was read earlier', async () => {
    const server = recorded();
    const first = page(server);
    first.net.on = false;
    first.saver.write(adding('caries', 26, ['O']));
    const early = server.read();
    const next = new TeethSaver({
      visitId: VISIT_ID,
      me: DENTIST,
      send: (body) => Promise.resolve({ kind: 'answered', result: server.write(body) }),
    });
    next.restore(must(first.saver.kept(), 'what waits'));
    expect(await next.flush()).toBe('saved');
    next.adopt(early);
    expect(
      next.view().mouth?.records.some((r) => r.tooth === 26 && r.values.item === 'caries'),
    ).toBe(true);
  });
});

describe('what the server takes no more', () => {
  it('a signed visit: nothing is lost in silence', async () => {
    const server = recorded();
    const own = page(server);
    server.isDraft = false;
    own.saver.write(adding('caries', 26, ['O']));
    expect(await own.saver.flush()).toBe('failed');
    expect(own.saver.view().state).toEqual({ kind: 'closed', code: 'visit_signed', count: 1 });
    expect(own.saver.kept()).not.toBeNull();
  });

  it('is empty once it was read, and holds the signing no more', async () => {
    const server = recorded();
    const own = page(server);
    server.isDraft = false;
    own.saver.write(adding('caries', 26, ['O']));
    expect(await own.saver.flush()).toBe('failed');
    own.saver.drop();
    expect(own.saver.kept()).toBeNull();
    expect(await own.saver.flush()).toBe('saved');
    expect(own.saver.write(adding('watch', 36))).toEqual({ refused: { code: 'forbidden' } });
  });

  it('one the contract cannot read is told alone, and the others go', async () => {
    const server = recorded();
    const bad = adding('crown', 27);
    let calls = 0;
    const saver = new TeethSaver({
      visitId: VISIT_ID,
      me: DENTIST,
      send: (body) => {
        calls += 1;
        return Promise.resolve(
          body.commands.some((c) => c.item === 'crown')
            ? { kind: 'unreadable' }
            : { kind: 'answered', result: server.write(structuredClone(body)) },
        );
      },
    });
    closers.push(saver.open());
    saver.adopt(server.read());
    saver.write(adding('caries', 26, ['O']));
    saver.write(bad);
    saver.write(adding('watch', 36));
    expect(await saver.flush()).toBe('refused');
    expect(calls).toBeLessThan(6);
    expect(saver.view().refusals).toMatchObject([{ code: 'impossible', teeth: [27] }]);
    expect(server.standing()).toEqual(expect.arrayContaining(['26 caries O', '36 watch']));
    // The visit still takes what is recorded next.
    saver.acknowledge();
    saver.write(adding('watch', 37));
    expect(await saver.flush()).toBe('saved');
  });

  it('one refused is told, and waits to be seen before the visit is signed', async () => {
    const server = recorded();
    const own = page(server);
    const helper = page(server, HELPER, 'assistant');
    // The screen of an assistant thinks it may.
    helper.saver.adopt(server.read());
    helper.saver.write({ kind: 'note', recordId: nextId(), tooth: 26, text: 'نص', ends: [] });
    expect(await helper.saver.flush()).toBe('refused');
    expect(helper.saver.view().refusals).toMatchObject([{ code: 'forbidden', teeth: [26] }]);
    helper.saver.acknowledge();
    expect(await helper.saver.flush()).toBe('saved');
    expect(helper.saver.kept()).toBeNull();
    expect(own.saver.view().refusals).toEqual([]);
  });
});

describe('a newer read', () => {
  it('is taken under what waits, and an older one never hides what was written', async () => {
    const server = recorded();
    const own = page(server);
    const before = server.read();
    own.saver.write(adding('caries', 26, ['O']));
    await own.saver.flush();
    own.saver.adopt(before);
    expect(standing(own)).toContain('26 caries O');
    own.net.on = false;
    own.saver.write(adding('watch', 36));
    server.add('fracture', 37, {}, { visitId: VISIT_ID, by: HELPER });
    own.saver.adopt(server.read());
    expect(standing(own)).toEqual(
      expect.arrayContaining(['36 watch', '37 fracture', '26 caries O']),
    );
  });

  it('cannot be known to be missing of a tooth that no answer spoke of', async () => {
    const server = recorded();
    const own = page(server);
    server.add('fracture', 37, {}, { visitId: VISIT_ID, by: HELPER });
    own.saver.write(adding('caries', 26, ['O']));
    await own.saver.flush();
    // Tooth 37 is not in that answer: nothing here can know. One that is, is whole.
    expect(own.saver.behind).toBe(false);
    expect(standing(own)).not.toContain('37 fracture');
  });

  it('is asked for when an answer has a later version of a tooth than its records make', async () => {
    const server = recorded();
    const more = new TeethSaver({
      visitId: VISIT_ID,
      me: DENTIST,
      send: (body) => {
        const result = server.write(structuredClone(body));
        const versions = result.mouth.versions.map((v) => ({ ...v, version: v.version + 1 }));
        return Promise.resolve({
          kind: 'answered',
          result: { ...result, mouth: { ...result.mouth, versions } },
        });
      },
    });
    more.adopt(server.read());
    more.write(adding('caries', 26, ['O']));
    await more.flush();
    expect(more.behind).toBe(true);
    more.adopt(server.read());
    expect(more.behind).toBe(false);
  });
});
