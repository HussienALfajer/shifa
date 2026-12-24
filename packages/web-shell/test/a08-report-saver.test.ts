// Slice A-08-07: the engine that saves a report's draft (spec A-08 criterion 19; the contract's
// «التقارير» rows): one second after the last change and at the latest three after the first; again
// by itself without an answer; a draft changed elsewhere kept beside the one typed here until the
// doctor picks; closed for good once issued or archived. And what of a visit goes into a field.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  allergyKey,
  answersOf,
  hasPart,
  type listOf,
  partOf,
  seenOf,
  togglePart,
} from '../src/clinical/reports/model.ts';
import { ReportSaver, type SaveAnswer } from '../src/clinical/reports/report-saver.ts';
import {
  ASPIRIN_ITEM,
  type Draft,
  PENICILLIN_ITEM,
  prefill,
  report,
} from './a08-reports-support.ts';

interface Body {
  expectVersion: number;
  answers: ReturnType<typeof listOf>;
}
type Answer = SaveAnswer | ((body: Body) => SaveAnswer | Promise<SaveAnswer>);

const ALL = { addressee: '', history: '', findings: '' };
const kept = ({ answers, expectVersion }: Body): Draft =>
  report(
    'medical_report',
    { ...ALL, ...Object.fromEntries(answers.map((a) => [a.linkId, a.text])) },
    { version: expectVersion + 1, updatedAt: '2026-12-03T07:48:00.000Z' },
  );
const done = (body: Body): SaveAnswer => ({ kind: 'done', draft: kept(body) });

function begin(...answers: Answer[]) {
  const sent: Body[] = [];
  const saver = new ReportSaver({
    draft: report('medical_report'),
    send: (body) => {
      sent.push(body);
      const answer = answers.shift() ?? done;
      return Promise.resolve(typeof answer === 'function' ? answer(body) : answer);
    },
  });
  return { saver, sent, close: saver.open() };
}
const said = (body: Body | undefined, linkId: string) =>
  body?.answers.find((a) => a.linkId === linkId)?.text;
const state = (saver: ReportSaver) => saver.view().state.kind;

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('when it saves', () => {
  it('one second after the last change, whole and trimmed, over its version', async () => {
    const { saver, sent } = begin();
    saver.change({ history: 'ألم' });
    await vi.advanceTimersByTimeAsync(700);
    saver.change({ history: 'ألم منذ يومين ' });
    await vi.advanceTimersByTimeAsync(900);
    expect(sent).toHaveLength(0);
    expect(state(saver)).toBe('unsaved');
    await vi.advanceTimersByTimeAsync(100);
    expect(sent).toEqual([
      {
        expectVersion: 2,
        answers: [
          { linkId: 'addressee', text: 'من يهمّه الأمر' },
          { linkId: 'history', text: 'ألم منذ يومين' },
        ],
      },
    ]);
    expect(state(saver)).toBe('saved');
    expect(saver.version).toBe(3);
  });

  it('at the latest three seconds after the first, and never for the same words', async () => {
    const { saver, sent } = begin();
    saver.change({ history: '  ' });
    await vi.advanceTimersByTimeAsync(5000);
    expect(sent).toHaveLength(0);
    for (let i = 1; i <= 7; i += 1) {
      saver.change({ history: 'أ'.repeat(i) });
      await vi.advanceTimersByTimeAsync(500);
    }
    expect(sent).toHaveLength(1);
  });

  it('what was typed while a save was on its way goes after it', async () => {
    let answer: (a: SaveAnswer) => void = () => undefined;
    const { saver, sent } = begin(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    saver.change({ history: 'ألم' });
    await vi.advanceTimersByTimeAsync(1000);
    saver.change({ history: 'ألم وحرارة' });
    await vi.advanceTimersByTimeAsync(5000);
    expect(sent).toHaveLength(1);
    const [first] = sent;
    if (first === undefined) throw new Error('nothing sent');
    answer(done(first));
    await vi.advanceTimersByTimeAsync(1000);
    expect(sent.map((b) => [b.expectVersion, said(b, 'history')])).toEqual([
      [2, 'ألم'],
      [3, 'ألم وحرارة'],
    ]);
    expect(saver.view().answers['history']).toBe('ألم وحرارة');
  });

  it('flush sends at once, and says whether everything arrived', async () => {
    const { saver, sent } = begin(done, { kind: 'none' });
    saver.change({ history: 'ألم' });
    expect(await saver.flush()).toBe(true);
    saver.change({ history: 'حرارة' });
    expect(await saver.flush()).toBe(false);
    expect(sent).toHaveLength(2);
    expect(saver.unsaved).toBe(true);
  });
});

describe('without an answer', () => {
  it('goes again with what is typed by then, waiting longer each time', async () => {
    const { saver, sent } = begin({ kind: 'none' }, { kind: 'none' });
    saver.change({ history: 'ألم' });
    await vi.advanceTimersByTimeAsync(1000);
    expect(state(saver)).toBe('waiting');
    saver.change({ history: 'ألم وحرارة' });
    await vi.advanceTimersByTimeAsync(4000);
    expect(sent).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(7000);
    expect(sent).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1000);
    expect(said(sent.at(-1), 'history')).toBe('ألم وحرارة');
    expect(state(saver)).toBe('saved');
  });

  it('goes at once when the connection is back, and never after the page is left', async () => {
    const { saver, sent, close } = begin({ kind: 'none' }, { kind: 'none' });
    saver.change({ history: 'ألم' });
    await vi.advanceTimersByTimeAsync(1000);
    saver.wake();
    await vi.advanceTimersByTimeAsync(0);
    expect(sent).toHaveLength(2);
    close();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(sent).toHaveLength(2);
  });
});

describe('a save that landed and was never answered', () => {
  const landed = report('medical_report', { ...ALL, history: 'ألم' }, { version: 3 });

  it('is one’s own: what was typed since goes over it, with no question', async () => {
    const { saver, sent } = begin({ kind: 'none' }, { kind: 'stale', draft: landed });
    saver.change({ addressee: '', history: 'ألم' });
    await vi.advanceTimersByTimeAsync(1000);
    saver.change({ history: 'ألم وحرارة' });
    await vi.advanceTimersByTimeAsync(5000);
    expect(state(saver)).toBe('saved');
    expect(sent.map((b) => b.expectVersion)).toEqual([2, 2, 3]);
    expect(said(sent[2], 'history')).toBe('ألم وحرارة');
  });

  it('is taken back when the words are what they were before it', async () => {
    const { saver, sent } = begin({ kind: 'none' }, { kind: 'stale', draft: landed });
    const { answers } = saver.view();
    saver.change({ addressee: '', history: 'ألم' });
    await vi.advanceTimersByTimeAsync(1000);
    saver.change({ history: '', ...answers });
    expect(saver.unsaved).toBe(true);
    await vi.advanceTimersByTimeAsync(5000);
    expect(state(saver)).toBe('saved');
    expect(said(sent.at(-1), 'history')).toBeUndefined();
    expect(sent.at(-1)?.expectVersion).toBe(3);
  });

  it('is not another’s: what a colleague’s device wrote still asks', async () => {
    const theirs = report('medical_report', { history: 'كُتبت هناك' }, { version: 3 });
    const { saver } = begin({ kind: 'none' }, { kind: 'stale', draft: theirs });
    saver.change({ history: 'ألم' });
    await vi.advanceTimersByTimeAsync(6000);
    expect(state(saver)).toBe('stale');
  });
});

describe('another version', () => {
  const theirs = report('medical_report', { history: 'كُتبت هناك' }, { version: 7 });

  it('waits for a choice; one’s own goes over theirs', async () => {
    const { saver, sent } = begin({ kind: 'stale', draft: theirs });
    saver.change({ history: 'كُتبت هنا' });
    await vi.advanceTimersByTimeAsync(20_000);
    expect(state(saver)).toBe('stale');
    expect(saver.view().answers['history']).toBe('كُتبت هنا');
    expect(sent).toHaveLength(1);
    saver.keepMine();
    await vi.advanceTimersByTimeAsync(0);
    expect(sent[1]?.expectVersion).toBe(7);
    expect(said(sent[1], 'history')).toBe('كُتبت هنا');
    expect(state(saver)).toBe('saved');
  });

  it('theirs replaces what is typed when picked, and at once when it says the same', async () => {
    const { saver, sent } = begin({ kind: 'stale', draft: theirs });
    saver.change({ history: 'كُتبت هنا' });
    await vi.advanceTimersByTimeAsync(1000);
    saver.keepTheirs();
    expect(saver.view().answers).toEqual(answersOf(theirs));
    expect(saver.version).toBe(7);
    const same = begin({ kind: 'stale', draft: theirs });
    same.saver.change({ history: 'كُتبت هناك' });
    await vi.advanceTimersByTimeAsync(1000);
    expect(state(same.saver)).toBe('saved');
    expect(sent).toHaveLength(1);
  });

  it('the same version read again brings the record as it is now, and keeps what is typed', () => {
    const { saver } = begin();
    saver.change({ history: 'ألم' });
    const now = prefill({ allergies: [PENICILLIN_ITEM, ASPIRIN_ITEM] });
    saver.adopt(report('medical_report', {}, { prefill: now }));
    expect(saver.view().draft.prefill.allergies).toHaveLength(2);
    expect(saver.view().answers['history']).toBe('ألم');
    expect(state(saver)).toBe('unsaved');
  });
});

describe('refused', () => {
  it('for good takes no more words, and keeps those typed on the screen', async () => {
    const { saver, sent } = begin({ kind: 'refused', why: 'issued', documentId: 'd-1' });
    saver.change({ history: 'ألم' });
    await vi.advanceTimersByTimeAsync(1000);
    expect(saver.view().state).toEqual({ kind: 'refused', why: 'issued', documentId: 'd-1' });
    saver.change({ history: 'ألم وحرارة' });
    await vi.advanceTimersByTimeAsync(5000);
    expect(sent).toHaveLength(1);
    expect(saver.view().answers['history']).toBe('ألم');
    expect(await saver.flush()).toBe(false);
  });

  it('for what it says goes again once that is changed', async () => {
    const { saver, sent } = begin({ kind: 'refused', why: 'invalid', documentId: null });
    saver.change({ history: 'ألم' });
    await vi.advanceTimersByTimeAsync(5000);
    expect(sent).toHaveLength(1);
    saver.change({ history: 'ألم وحرارة' });
    await vi.advanceTimersByTimeAsync(1000);
    expect(state(saver)).toBe('saved');
  });
});

describe('what the record has', () => {
  it('of the visit goes into its field, in the note’s order', () => {
    const offered = prefill({
      sections: [
        { linkId: 'chief_complaint', text: ' ألم ' },
        { linkId: 'present_illness', text: 'منذ يومين' },
      ],
    });
    expect(partOf(offered, 'history')).toBe('ألم\nمنذ يومين');
    expect(partOf(offered, 'findings')).toBe('');
    expect(partOf(offered, 'diagnosis')).toBe('التهاب البلعوم الحاد');
  });

  it('is added under what is written, and taken out again', () => {
    const both = togglePart('كتبته أنا', 'من الزيارة');
    expect(both).toBe('كتبته أنا\nمن الزيارة');
    expect(togglePart(both, 'من الزيارة')).toBe('كتبته أنا');
    expect(togglePart(' ', 'من الزيارة')).toBe('من الزيارة');
  });

  it('is only there on lines of its own, and nothing else is moved with it', () => {
    // «سكري» inside «سكري حملي» is not the part.
    expect(hasPart('سكري حملي', 'سكري')).toBe(false);
    expect(togglePart('سكري حملي', 'سكري')).toBe('سكري حملي\nسكري');
    expect(togglePart('سكري حملي\nسكري', 'سكري')).toBe('سكري حملي');
    expect(togglePart('أول\n\nسكري\n\nآخر', 'سكري')).toBe('أول\n\n\nآخر');
    expect(togglePart('سكري\nآخر', 'سكري')).toBe('آخر');
  });

  it('two reads differ by an allergy, its wording or its state, not by their order', () => {
    const one = prefill({ allergies: [PENICILLIN_ITEM, ASPIRIN_ITEM] });
    const other = prefill({ allergies: [ASPIRIN_ITEM, PENICILLIN_ITEM] });
    expect(allergyKey(one)).toBe(allergyKey(other));
    const reworded = prefill({ allergies: [ASPIRIN_ITEM, { ...PENICILLIN_ITEM, revision: 2 }] });
    expect(allergyKey(reworded)).not.toBe(allergyKey(one));
    expect(seenOf(prefill())).toEqual({
      state: 'recorded',
      allergies: [{ historyItemId: PENICILLIN_ITEM.historyItemId, revision: 1 }],
    });
  });
});
