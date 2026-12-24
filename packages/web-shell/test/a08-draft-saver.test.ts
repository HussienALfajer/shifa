// Slice A-08-06: the engine that saves a prescription's draft (spec A-08 criteria 5, 13–15, 38): one
// second after the last change and at the latest three after the first, a drug just added at once;
// the same command again after a lost answer; the allergy check only ever the server's word; and a
// draft changed elsewhere kept beside the one typed here until the doctor picks.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type AckAnswer,
  type DraftAnswer,
  DraftSaver,
} from '../src/clinical/prescription/draft-saver.ts';
import {
  type DraftContent,
  drugLine,
  freeLine,
  nameOf,
  type Prescription,
  type SaveRequest,
} from '../src/clinical/prescription/model.ts';
import {
  AMOXICILLIN,
  CLEAR,
  dose,
  IBUPROFEN,
  LIST,
  line,
  MATCH,
  PARACETAMOL,
  prescription,
} from './a08-prescription-support.ts';

const LATER = '2026-12-03T07:48:00.000Z';

/** The draft `body` makes, as the server answers it. */
const kept = (body: SaveRequest, version = body.expectVersion + 1): Prescription =>
  prescription(
    body.lines.map((l, i) => ({
      ...line(i + 1, LIST.find((d) => d.id === l.drug?.id) ?? null, {
        dose: l.dose,
        freeText: l.freeText,
        quantity: l.quantity,
      }),
      id: l.id,
    })),
    { version, advice: body.advice, updatedAt: LATER },
  );
const saved = (body: SaveRequest): DraftAnswer => ({ kind: 'saved', prescription: kept(body) });

type Answer = DraftAnswer | ((body: SaveRequest) => DraftAnswer | Promise<DraftAnswer>);

function begin(...answers: Answer[]) {
  const sent: SaveRequest[] = [];
  const saver = new DraftSaver({
    prescription: prescription(),
    send: (body) => {
      sent.push(body);
      const answer = answers.shift() ?? saved;
      return Promise.resolve(typeof answer === 'function' ? answer(body) : answer);
    },
  });
  const close = saver.open();
  const names = () => saver.view().lines.map(nameOf);
  return { saver, sent, close, names };
}

const advice = (words: string) => (c: DraftContent) => ({ ...c, advice: words });
const added = (l = drugLine(AMOXICILLIN)) => {
  const next = (c: DraftContent) => ({ ...c, lines: [...c.lines, l] });
  return { l, next };
};

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('when it saves', () => {
  it('one second after the last change, whole, over its version', async () => {
    const { saver, sent } = begin();
    saver.change(advice('سوائل'));
    await vi.advanceTimersByTimeAsync(700);
    saver.change(advice('سوائل وراحة'));
    await vi.advanceTimersByTimeAsync(900);
    expect(sent).toHaveLength(0);
    expect(saver.view().state.kind).toBe('unsaved');
    await vi.advanceTimersByTimeAsync(100);
    expect(sent).toMatchObject([{ expectVersion: 2, advice: 'سوائل وراحة' }]);
    expect(sent[0]?.lines).toHaveLength(1);
    expect(saver.view().state).toEqual({ kind: 'saved', at: LATER });
    expect(saver.unsaved).toBe(false);
  });

  it('at the latest three seconds after the first, while typing goes on', async () => {
    const { saver, sent } = begin();
    for (let i = 1; i <= 7; i += 1) {
      saver.change(advice('أ'.repeat(i)));
      await vi.advanceTimersByTimeAsync(500);
    }
    expect(sent).toHaveLength(1);
  });

  it('at once for a drug just added; the next save goes over the version that made', async () => {
    const { saver, sent } = begin();
    saver.change(added().next, { now: true });
    await vi.advanceTimersByTimeAsync(0);
    expect(sent).toHaveLength(1);
    saver.change(advice('راحة'));
    await vi.advanceTimersByTimeAsync(1000);
    expect(sent.map((b) => b.expectVersion)).toEqual([2, 3]);
  });

  it('not at all for what says the same', async () => {
    const { saver, sent } = begin();
    saver.change(advice('  '));
    await vi.advanceTimersByTimeAsync(5000);
    expect(sent).toHaveLength(0);
  });

  it('what was typed while a save was on its way goes after it', async () => {
    let answer: (a: DraftAnswer) => void = () => undefined;
    const { saver, sent } = begin(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    saver.change(advice('راحة'));
    await vi.advanceTimersByTimeAsync(1000);
    saver.change(advice('راحة وسوائل'));
    await vi.advanceTimersByTimeAsync(5000);
    expect(sent).toHaveLength(1);
    const [first] = sent;
    if (first === undefined) throw new Error('nothing sent');
    answer(saved(first));
    await vi.advanceTimersByTimeAsync(1000);
    expect(sent.map((b) => b.advice)).toEqual(['راحة', 'راحة وسوائل']);
    expect(saver.view().advice).toBe('راحة وسوائل');
  });

  it('names the template its lines came from, once', async () => {
    const { saver, sent } = begin();
    saver.change(added().next, { now: true, templateId: 'template-1' });
    await vi.advanceTimersByTimeAsync(0);
    saver.change(advice('راحة'));
    await vi.advanceTimersByTimeAsync(1000);
    expect(sent.map((b) => b.usedTemplateId)).toEqual(['template-1', undefined]);
  });
});

describe('without an answer', () => {
  it('goes again as it was, with the same command, waiting longer each time', async () => {
    const { saver, sent } = begin({ kind: 'none' }, { kind: 'none' });
    saver.change(advice('راحة'));
    await vi.advanceTimersByTimeAsync(1000);
    expect(saver.view().state.kind).toBe('waiting');
    saver.change(advice('راحة وسوائل'));
    await vi.advanceTimersByTimeAsync(4000);
    expect(sent).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(7000);
    expect(sent).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(2000);
    expect(new Set(sent.slice(0, 3).map((b) => b.commandId)).size).toBe(1);
    expect(sent.at(-1)?.advice).toBe('راحة وسوائل');
    expect(saver.unsaved).toBe(false);
  });

  it('goes at once when the connection is back, and never after the page is left', async () => {
    const { saver, sent, close } = begin({ kind: 'none' }, { kind: 'none' });
    saver.change(advice('راحة'));
    await vi.advanceTimersByTimeAsync(1000);
    saver.wake();
    await vi.advanceTimersByTimeAsync(0);
    expect(sent).toHaveLength(2);
    close();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(sent).toHaveLength(2);
  });
});

describe('the allergy check', () => {
  it('is nothing for a line the server has not seen, then its word', async () => {
    const { saver } = begin();
    const { l, next } = added();
    saver.change(next, { now: true });
    expect(saver.view().checks.has(l.id)).toBe(false);
    await vi.advanceTimersByTimeAsync(0);
    expect(saver.view().checks.get(l.id)).toEqual(MATCH);
  });

  it('is acknowledged after what is typed is saved, over that version', async () => {
    const { saver, sent } = begin();
    const { l, next } = added();
    saver.change(next, { now: true });
    await vi.advanceTimersByTimeAsync(0);
    saver.change(advice('راحة'));
    const asked: number[] = [];
    const acknowledgement = { reason: 'لا بديل مناسب', at: LATER };
    const end = await saver.acknowledge(l.id, (version): Promise<AckAnswer> => {
      asked.push(version);
      const line2 = line(2, AMOXICILLIN, { safety: { ...MATCH, acknowledgement } });
      return Promise.resolve({ kind: 'done', line: line2, version: version + 1, at: LATER });
    });
    expect(end).toBe('done');
    expect(sent).toHaveLength(2);
    expect(asked).toEqual([4]);
    expect(saver.view().checks.get(l.id)?.acknowledgement).toEqual(acknowledgement);
    expect(saver.knows(5)).toBe(true);
    expect(saver.unsaved).toBe(false);
  });

  it('is not acknowledged while the draft is not saved', async () => {
    const { saver } = begin({ kind: 'none' });
    saver.change(advice('راحة'));
    const send = vi.fn();
    expect(await saver.acknowledge('line', send)).toBe('unsaved');
    expect(send).not.toHaveBeenCalled();
  });

  it('is taken from a newer read of the same version', () => {
    const { saver } = begin();
    saver.adopt(prescription([line(1, PARACETAMOL, { safety: MATCH })]));
    expect([...saver.view().checks.values()]).toEqual([MATCH]);
    saver.adopt(prescription([line(1, PARACETAMOL, { safety: CLEAR })], { version: 1 }));
    expect([...saver.view().checks.values()]).toEqual([MATCH]);
  });
});

describe('changed on another device', () => {
  const other = prescription([line(1, PARACETAMOL), line(7, IBUPROFEN)], {
    version: 6,
    advice: 'سوائل',
    updatedAt: LATER,
  });
  const stale: DraftAnswer = { kind: 'stale', prescription: other };

  it('is taken silently when nothing is typed here', () => {
    const { saver, names } = begin();
    saver.adopt(other);
    expect(names()).toEqual(['Paracetamol', 'Ibuprofen']);
    expect(saver.view().state).toEqual({ kind: 'saved', at: LATER });
  });

  it('keeps both and saves nothing until one is picked', async () => {
    const { saver, sent, names } = begin(stale);
    saver.change(added().next, { now: true });
    await vi.advanceTimersByTimeAsync(0);
    expect(saver.view().state.kind).toBe('stale');
    expect(names()).toEqual(['Paracetamol', 'Amoxicillin']);
    expect(saver.view().theirs?.content.lines.map(nameOf)).toEqual(['Paracetamol', 'Ibuprofen']);
    saver.change(advice('لا يُكتب'));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(sent).toHaveLength(1);
    expect(saver.view().advice).toBe('');
  });

  it('mine goes over theirs', async () => {
    const { saver, sent, names } = begin(stale);
    saver.change(added().next, { now: true });
    await vi.advanceTimersByTimeAsync(0);
    saver.keepMine();
    await vi.advanceTimersByTimeAsync(0);
    expect(sent.at(-1)).toMatchObject({ expectVersion: 6, advice: null });
    expect(names()).toEqual(['Paracetamol', 'Amoxicillin']);
    expect(saver.view().state.kind).toBe('saved');
  });

  it('theirs is taken as it is, and sends nothing', async () => {
    const { saver, sent, names } = begin(stale);
    saver.change(added().next, { now: true });
    await vi.advanceTimersByTimeAsync(0);
    saver.keepSaved();
    await vi.advanceTimersByTimeAsync(5000);
    expect(sent).toHaveLength(1);
    expect(names()).toEqual(['Paracetamol', 'Ibuprofen']);
    expect(saver.unsaved).toBe(false);
  });

  it('both joined are saved together', async () => {
    const { saver, sent, names } = begin(stale);
    saver.change(added().next, { now: true });
    await vi.advanceTimersByTimeAsync(0);
    saver.merge();
    await vi.advanceTimersByTimeAsync(0);
    expect(names()).toEqual(['Paracetamol', 'Amoxicillin', 'Ibuprofen']);
    expect(sent.at(-1)?.lines).toHaveLength(3);
  });

  // A save repeated after a lost answer is answered with the draft as it is by now.
  it('is never called saved for a save whose answer was lost: it is taken when nothing is typed since', async () => {
    const { saver, sent, names } = begin({ kind: 'none' }, { kind: 'saved', prescription: other });
    saver.change(added().next, { now: true });
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(4000);
    expect(new Set(sent.map((b) => b.commandId)).size).toBe(1);
    expect(names()).toEqual(['Paracetamol', 'Ibuprofen']);
    expect(saver.view().taken).toBe(1);
    saver.change(advice('راحة'));
    await vi.advanceTimersByTimeAsync(1000);
    expect(sent.at(-1)).toMatchObject({ expectVersion: 6 });
    expect(sent.at(-1)?.lines).toHaveLength(2);
  });

  it('nor when more is typed since: both wait for a choice', async () => {
    const { saver, sent } = begin({ kind: 'none' }, { kind: 'saved', prescription: other });
    saver.change(added().next, { now: true });
    await vi.advanceTimersByTimeAsync(0);
    saver.change(advice('راحة'));
    await vi.advanceTimersByTimeAsync(4000);
    expect(saver.view().state.kind).toBe('stale');
    expect(sent).toHaveLength(2);
  });

  it('leaves no check standing while words typed here keep the newer version out', () => {
    const { saver } = begin();
    saver.change(advice('راحة'));
    saver.adopt(other);
    expect(saver.view().checks.size).toBe(0);
  });

  it('asks nothing when both say the same', async () => {
    const { saver, sent } = begin((body) => ({ kind: 'stale', prescription: kept(body, 9) }));
    saver.change(advice('راحة'));
    await vi.advanceTimersByTimeAsync(1000);
    expect(saver.view().state).toEqual({ kind: 'saved', at: LATER });
    expect(sent).toHaveLength(1);
  });
});

describe('refused', () => {
  it('for good: nothing more is taken, and the words stay', async () => {
    const { saver, sent } = begin({ kind: 'refused', closed: true });
    saver.change(advice('راحة'));
    await vi.advanceTimersByTimeAsync(1000);
    saver.change(advice('بعدها'));
    await vi.advanceTimersByTimeAsync(5000);
    expect(sent).toHaveLength(1);
    expect(saver.view()).toMatchObject({
      advice: 'راحة',
      state: { kind: 'refused', closed: true },
    });
    expect(saver.unsaved).toBe(true);
  });

  it('for its content: goes again once it is mended', async () => {
    const { saver, sent } = begin({ kind: 'refused', closed: false });
    saver.change(advice('راحة'));
    await vi.advanceTimersByTimeAsync(1000);
    saver.change(advice('راحة تامة'));
    await vi.advanceTimersByTimeAsync(1000);
    expect(sent).toHaveLength(2);
    expect(saver.view().state.kind).toBe('saved');
  });
});

it('free text without its instruction is held here and said so', async () => {
  const { saver, sent, names } = begin();
  saver.change(added(freeLine('شاي بابونج')).next, { now: true });
  await vi.advanceTimersByTimeAsync(5000);
  expect(sent).toHaveLength(0);
  expect(saver.view().state.kind).toBe('incomplete');
  expect(saver.unsaved).toBe(true);
  // A newer draft from elsewhere does not drop it.
  saver.adopt(prescription([line(1, PARACETAMOL)], { version: 3, advice: 'راحة' }));
  expect(names()).toEqual(['Paracetamol', 'شاي بابونج']);
});

it('a drug edited or withdrawn since it was copied is said as the server has it now', async () => {
  const now = { ...AMOXICILLIN, strength: '875 mg', state: 'archived' as const };
  const { saver } = begin((body) => {
    const answer = kept(body);
    const lines = answer.lines.map((l) => (l.drug?.id === now.id ? { ...l, drug: now } : l));
    return { kind: 'saved', prescription: { ...answer, lines } };
  });
  const { l, next } = added();
  saver.change(next, { now: true });
  expect(await saver.flush()).toBe(true);
  expect(saver.view().lines.find((x) => x.id === l.id)?.drug).toEqual(now);
  // Nothing of the doctor's changed by it: nothing goes again.
  expect(saver.view().state.kind).toBe('saved');
});

it('one line changed twice is saved as it ends', async () => {
  const { saver, sent } = begin();
  const dosed = (amount: string) => (c: DraftContent) => ({
    ...c,
    lines: c.lines.map((l) => ({ ...l, dose: dose({ amount }) })),
  });
  saver.change(dosed('2'));
  saver.change(dosed('0.5'));
  expect(await saver.flush()).toBe(true);
  expect(sent.map((b) => b.lines[0]?.dose?.amount)).toEqual(['0.5']);
});
