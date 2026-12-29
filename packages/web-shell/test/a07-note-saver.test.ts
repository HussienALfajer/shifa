// Slice A-07-11: the engine that saves the draft note (spec A-07 criteria 7, 31, 34): 1.5 s after
// typing stops and at the latest 10 s after the first letter, only the changed sections, the same
// command again after a lost answer, both texts kept on a conflict, the copy mark until the first
// edit, a newer read never over what is typed, and its own signals known by their version.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertPhrase } from '../src/clinical/visit/insert.ts';
import {
  NoteSaver,
  type SaveAnswer,
  type SaveBody,
  type SavedText,
} from '../src/clinical/visit/note-saver.ts';

const AT = '2026-12-03T07:46:00.000Z';
const LATER = '2026-12-03T07:48:00.000Z';
const SOURCE = { visitId: 'v0', doctorName: 'د. سامر', signedAt: AT };
const text = (linkId: string, words = '', version = 0): SavedText => ({
  linkId,
  text: words,
  version,
  copiedFrom: null,
});

type Answer = SaveAnswer | ((body: SaveBody) => SaveAnswer);
const saved = (body: SaveBody): SaveAnswer => ({
  kind: 'saved',
  version: 9,
  at: LATER,
  sections: body.sections.map((s) => ({
    ...text(s.linkId, s.text, s.baseVersion + 1),
    copiedFrom: s.copiedFrom ? SOURCE : null,
  })),
});

/** A saver over two sections; `answers` in turn, then every save is saved. */
function start(...answers: Answer[]) {
  const sent: SaveBody[] = [];
  let id = 0;
  const saver = new NoteSaver({
    sections: [text('plan', 'راحة', 2), text('examination')],
    updatedAt: AT,
    newId: () => `command-${String((id += 1))}`,
    send: (body) => {
      sent.push(body);
      const answer = answers.shift() ?? saved;
      return Promise.resolve(typeof answer === 'function' ? answer(body) : answer);
    },
  });
  const close = saver.open();
  const of = (linkId: string) => {
    const found = saver.view().sections.find((s) => s.linkId === linkId);
    if (!found) throw new Error(linkId);
    return found;
  };
  return { saver, sent, close, of };
}

const conflict = (server: string): SaveAnswer => ({
  kind: 'conflict',
  sections: [],
  conflicts: [
    {
      linkId: 'plan',
      server: { text: server, version: 3, savedAt: LATER, byName: 'د. سامر', dentalRecords: [] },
    },
  ],
});

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('when it saves', () => {
  it('1.5 s after typing stops, the changed section only, over its version', async () => {
    const { saver, sent } = start();
    saver.edit('plan', 'راحة و');
    await vi.advanceTimersByTimeAsync(1000);
    saver.edit('plan', 'راحة وسوائل');
    await vi.advanceTimersByTimeAsync(1400);
    expect(sent).toHaveLength(0);
    expect(saver.view().state.kind).toBe('unsaved');
    await vi.advanceTimersByTimeAsync(200);
    expect(sent.map((b) => b.sections)).toEqual([
      [{ linkId: 'plan', text: 'راحة وسوائل', baseVersion: 2 }],
    ]);
    expect(saver.view().state).toEqual({ kind: 'saved', at: LATER });
    expect(saver.unsaved).toBe(false);
  });

  it('at the latest 10 s after the first letter, while typing goes on', async () => {
    const { saver, sent } = start();
    for (let i = 1; i <= 11; i += 1) {
      saver.edit('plan', 'ا'.repeat(i));
      await vi.advanceTimersByTimeAsync(1000);
    }
    expect(sent).toHaveLength(1);
  });

  it('one save at a time while typing goes on: a letter typed during one waits its turn', async () => {
    let n = 0;
    const { saver, sent } = start((body) => {
      saver.edit('plan', `راحة ${'ا'.repeat((n += 1))}`);
      return saved(body);
    });
    saver.edit('plan', 'راحة و');
    await vi.advanceTimersByTimeAsync(1600);
    expect(sent).toHaveLength(1);
    expect(saver.view().state.kind).toBe('unsaved');
    await vi.advanceTimersByTimeAsync(1600);
    expect(sent).toHaveLength(2);
    expect(saver.view().state.kind).toBe('saved');
  });

  it('a flush during a timed save goes on to the last letter', async () => {
    let flushed: Promise<unknown> = Promise.resolve();
    const { saver, sent } = start((body) => {
      saver.edit('plan', 'راحة وسوائل');
      flushed = Promise.resolve().then(() => saver.flush());
      return saved(body);
    });
    saver.edit('plan', 'راحة و');
    await vi.advanceTimersByTimeAsync(1500);
    expect(await flushed).toBe('saved');
    expect(sent).toHaveLength(2);
    expect(saver.unsaved).toBe(false);
  });

  it('nothing for a text put back as it was, nor once closed', async () => {
    const { saver, sent, close } = start();
    saver.edit('plan', 'راحة تامة');
    saver.edit('plan', 'راحة');
    await vi.advanceTimersByTimeAsync(20_000);
    expect(sent).toHaveLength(0);
    close();
    saver.edit('plan', 'آخر');
    await vi.advanceTimersByTimeAsync(20_000);
    expect(sent).toHaveLength(0);
    expect(saver.unsaved).toBe(true);
  });

  it('what is typed during a save goes in the next one, over the new version', async () => {
    const { saver, sent } = start((body) => {
      saver.edit('plan', 'راحة وسوائل ودواء');
      return saved(body);
    });
    saver.edit('plan', 'راحة وسوائل');
    expect(await saver.flush()).toBe('saved');
    expect(sent[1]?.sections).toEqual([
      { linkId: 'plan', text: 'راحة وسوائل ودواء', baseVersion: 3 },
    ]);
  });
});

describe('when the save fails', () => {
  it('sends the same command again after a lost answer, then what came after', async () => {
    const { saver, sent } = start({ kind: 'none' });
    saver.edit('plan', 'أول');
    expect(await saver.flush()).toBe('failed');
    expect(saver.view().state.kind).toBe('waiting');
    saver.edit('examination', 'سليم');
    // The retry's own time, then a pause in typing.
    await vi.advanceTimersByTimeAsync(4100 + 1600);
    expect(sent.map((b) => b.commandId)).toEqual(['command-1', 'command-1', 'command-2']);
    expect(sent[1]).toEqual(sent[0]);
    expect(sent[2]?.sections.map((s) => s.linkId)).toEqual(['examination']);
    expect(saver.view().state.kind).toBe('saved');
  });

  it('stops at a refusal and keeps the text', async () => {
    const { saver, sent, of } = start({ kind: 'refused', code: 'visit_signed' });
    saver.edit('plan', 'أول');
    expect(await saver.flush()).toBe('failed');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(sent).toHaveLength(1);
    expect(saver.view().state).toEqual({ kind: 'refused', code: 'visit_signed' });
    expect(of('plan').text).toBe('أول');
  });
});

describe('a conflict', () => {
  it('keeps both texts, and one’s own is saved over the other’s version', async () => {
    const { saver, sent, of } = start(conflict('نص اللوح'));
    saver.edit('plan', 'نصّي');
    expect(await saver.flush()).toBe('conflict');
    expect(of('plan')).toMatchObject({ text: 'نصّي', conflict: { text: 'نص اللوح' } });
    await vi.advanceTimersByTimeAsync(20_000);
    expect(sent).toHaveLength(1);
    saver.keepMine('plan');
    await vi.advanceTimersByTimeAsync(0);
    expect(sent[1]?.sections).toEqual([{ linkId: 'plan', text: 'نصّي', baseVersion: 3 }]);
    expect(saver.view().state.kind).toBe('saved');
  });

  it('or the saved one stays, with nothing sent', async () => {
    const { saver, sent, of } = start(conflict('نص اللوح'));
    saver.edit('plan', 'نصّي');
    await saver.flush();
    saver.keepServer('plan');
    await vi.advanceTimersByTimeAsync(20_000);
    expect(of('plan')).toMatchObject({ text: 'نص اللوح', conflict: null });
    expect(sent).toHaveLength(1);
    expect(saver.unsaved).toBe(false);
  });

  it('the same words on both devices are none', async () => {
    const { saver, of } = start(conflict('نصّي'));
    saver.edit('plan', 'نصّي');
    expect(await saver.flush()).toBe('saved');
    expect(of('plan').conflict).toBeNull();
  });
});

describe('a copied text', () => {
  it('is saved with its source, and an edit takes the mark away', async () => {
    const { saver, sent, of } = start();
    saver.copy('examination', 'سليم', SOURCE);
    expect(of('examination')).toMatchObject({ copiedFrom: SOURCE, beforeCopy: '' });
    await saver.flush();
    expect(sent[0]?.sections).toEqual([
      { linkId: 'examination', text: 'سليم', baseVersion: 0, copiedFrom: 'v0' },
    ]);
    saver.edit('examination', 'سليم تمامًا');
    await saver.flush();
    expect(of('examination').copiedFrom).toBeNull();
    expect(sent[1]?.sections[0]).toMatchObject({ copiedFrom: null, baseVersion: 1 });
  });

  it('undone, gives back what it replaced', () => {
    const { saver, of } = start();
    saver.copy('plan', 'منسوخ', SOURCE);
    saver.undoCopy('plan');
    expect(of('plan')).toMatchObject({ text: 'راحة', copiedFrom: null, beforeCopy: null });
  });

  it('no longer the source’s words: saved as the doctor’s own', async () => {
    const { saver, sent } = start({ kind: 'not_copied' });
    saver.copy('examination', 'سليم', SOURCE);
    expect(await saver.flush()).toBe('saved');
    expect(sent[1]?.sections[0]).not.toHaveProperty('copiedFrom', 'v0');
  });

  it('a refused copy takes no mark from a section copied meanwhile', async () => {
    const { saver, sent, of } = start(() => {
      saver.copy('plan', 'منسوخ', SOURCE);
      return { kind: 'not_copied' };
    });
    saver.copy('examination', 'سليم', SOURCE);
    await saver.flush();
    expect(sent[1]?.sections).toContainEqual({
      linkId: 'plan',
      text: 'منسوخ',
      baseVersion: 2,
      copiedFrom: 'v0',
    });
    expect(of('plan').copiedFrom).toEqual(SOURCE);
  });
});

describe('a newer read of the visit', () => {
  it('fills what is untouched and never what is typed', async () => {
    const { saver, sent, of } = start();
    saver.edit('plan', 'نصّي');
    saver.adopt([text('plan', 'نص اللوح', 3), text('examination', 'سليم', 1)], LATER);
    expect(of('plan').text).toBe('نصّي');
    expect(of('examination').text).toBe('سليم');
    // Over the version it was typed on, so the server answers the conflict.
    await saver.flush();
    expect(sent[0]?.sections[0]?.baseVersion).toBe(2);
  });

  it('an older one changes nothing', async () => {
    const { saver, of } = start();
    saver.edit('plan', 'جديد');
    await saver.flush();
    saver.adopt([text('plan', 'راحة', 2), text('examination')], AT);
    expect(of('plan').text).toBe('جديد');
    expect(saver.view().state).toEqual({ kind: 'saved', at: LATER });
  });

  it('knows the version its own save made, once', async () => {
    const { saver } = start();
    saver.edit('plan', 'جديد');
    await saver.flush();
    expect([saver.takeOwn(9), saver.takeOwn(9), saver.takeOwn(8)]).toEqual([true, false, false]);
  });

  it('never counts a version it may not have made as its own', async () => {
    // Repeated after a lost answer: the version is the visit's now, perhaps another device's.
    const lost = start({ kind: 'none' });
    lost.saver.edit('plan', 'جديد');
    await lost.saver.flush();
    await lost.saver.flush();
    expect(lost.sent).toHaveLength(2);
    expect(lost.saver.takeOwn(9)).toBe(false);
    // Nothing written: the words were there already.
    const same = start((body) => ({
      kind: 'saved',
      version: 9,
      at: LATER,
      sections: body.sections.map((s) => text(s.linkId, s.text, s.baseVersion)),
    }));
    same.saver.edit('plan', 'جديد');
    await same.saver.flush();
    expect(same.saver.takeOwn(9)).toBe(false);
  });
});

describe('a phrase put into the text', () => {
  it('goes at the caret with one space around it, over a selection', () => {
    expect(insertPhrase('', { start: 0, end: 0 }, 'سعال', 100)).toEqual({ text: 'سعال', caret: 4 });
    expect(insertPhrase('حرارة', { start: 5, end: 5 }, 'سعال', 100)?.text).toBe('حرارة سعال');
    expect(insertPhrase('حرارة.', { start: 5, end: 5 }, 'سعال', 100)?.text).toBe('حرارة سعال.');
    expect(insertPhrase('حرارة عالية', { start: 6, end: 11 }, 'سعال', 100)?.text).toBe(
      'حرارة سعال',
    );
  });

  it('is refused when the section would be too long', () => {
    expect(insertPhrase('حرارة', { start: 5, end: 5 }, 'سعال', 9)).toBeNull();
  });
});

describe('the tooth records a section names (B-01-07)', () => {
  const R1 = { recordId: 'r1', version: 1 };
  const lines = [{ text: 'السن 26: نخر.', records: [R1] }];

  it('go with their lines, stay through later edits, and are all named each time', async () => {
    const { saver, sent, of, close } = start();
    saver.edit('examination', 'فم نظيف.');
    saver.addRecords('examination', lines);
    expect(of('examination').text).toBe('فم نظيف.\nالسن 26: نخر.');
    await saver.flush();
    expect(sent[0]?.sections).toMatchObject([{ linkId: 'examination', dentalRecords: [R1] }]);
    saver.edit('examination', 'السن 26: نخر عميق.');
    saver.addRecords('examination', [
      { text: 'تصحيح أو إضافة، السن 26: تاج.', records: [{ recordId: 'r1', version: 2 }] },
    ]);
    await saver.flush();
    expect(sent[1]?.sections[0]?.dentalRecords).toEqual([{ recordId: 'r1', version: 2 }]);
    expect(saver.unsaved).toBe(false);
    close();
  });

  it('stay named when the text is cut out and put back, and not once it is copied over', async () => {
    const { saver, sent, of, close } = start();
    saver.addRecords('examination', lines);
    await saver.flush();
    const words = of('examination').text;
    saver.edit('examination', '');
    saver.edit('examination', words);
    expect(of('examination').noted).toEqual([R1]);
    saver.copy('examination', 'نص الزيارة السابقة', {
      visitId: 'visit-0',
      signedAt: '2026-11-01T09:00:00Z',
      doctorName: 'د. سامر',
    });
    await saver.flush();
    expect(sent[1]?.sections[0]?.dentalRecords).toEqual([]);
    // A section that never named one says nothing of them.
    saver.edit('plan', 'راحة تامة');
    await saver.flush();
    expect(sent[2]?.sections[0]).not.toHaveProperty('dentalRecords');
    close();
  });

  it('are kept on the device with the words, and come back with them', () => {
    const one = start();
    one.saver.addRecords('examination', lines);
    const kept = one.saver.kept();
    one.close();
    const two = start();
    if (kept) two.saver.restore({ ...kept, command: null });
    expect(two.of('examination').noted).toEqual([R1]);
    two.close();
  });

  it('are taken with a newer read, and with the other device’s text', async () => {
    const other = (body: SaveBody): SaveAnswer => ({
      kind: 'conflict',
      sections: [],
      conflicts: [
        {
          linkId: 'examination',
          server: {
            text: 'نص اللوح',
            version: body.sections.length + 2,
            savedAt: LATER,
            byName: 'د. سامر',
            dentalRecords: [R1],
          },
        },
      ],
    });
    const { saver, of, close } = start(other);
    saver.edit('examination', 'فم نظيف.');
    await saver.flush();
    saver.keepServer('examination');
    expect(of('examination').noted).toEqual([R1]);
    saver.adopt([text('examination', 'نص اللوح', 9)], LATER, []);
    expect(of('examination').noted).toEqual([]);
    close();
  });
});
