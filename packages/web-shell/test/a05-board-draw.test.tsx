// Slice A-05-11 review fixes: a held F key calls once (no auto-repeat, no modifier chords); the
// day's summary moves with the card a press drew (its own signal is already held, so nothing
// refetches it); a read that left before a press keeps the newer card the press drew. The
// strip's first row is this PC's tier-1 window (A-05-12's `/tv?local=`).
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { newestCards } from '../src/queue/data.ts';
import {
  boardApi,
  bodiesOf,
  buttonNamed,
  closeBoard,
  hasButton,
  openBoard,
  pressKey,
} from './a05-board-bench.tsx';
import { FIRST, IN_ROOM, Q_SAMER, SECOND, samerCard, today } from './a05-board-support.ts';
import { click, flush } from './render.tsx';
import { json } from './support.ts';

afterEach(async () => {
  await closeBoard();
  vi.restoreAllMocks();
});

const called = samerCard({
  version: 8,
  inRoom: { ...FIRST, status: 'in_room', inRoomSince: '2026-12-03T07:41:00.000Z' },
  waiting: [SECOND],
  counts: { waiting: 1, done: 10, noShow: 1 },
});

async function keyDown(init: KeyboardEventInit): Promise<void> {
  await act(async () => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, ...init }));
    await Promise.resolve();
  });
  await flush(60);
}

describe('the keys', () => {
  it('a repeat of a held F1, or F1 with a modifier, calls nobody', async () => {
    const bench = boardApi();
    bench.api.answers[`/api/queue/${Q_SAMER}/next`] = () =>
      json(200, { card: called, call: null, done: IN_ROOM });
    await openBoard(bench);
    await pressKey('F1');
    expect(bodiesOf(bench.api, `/queue/${Q_SAMER}/next`)).toHaveLength(1);
    await keyDown({ key: 'F1', repeat: true });
    await keyDown({ key: 'F1', ctrlKey: true });
    await keyDown({ key: 'F1', shiftKey: true });
    expect(bodiesOf(bench.api, `/queue/${Q_SAMER}/next`)).toHaveLength(1);
  });
});

describe('the summary', () => {
  it('moves with the card a press drew', async () => {
    const bench = boardApi();
    bench.api.answers[`/api/queue/${Q_SAMER}/next`] = () =>
      json(200, { card: called, call: null, done: IN_ROOM });
    const root = await openBoard(bench);
    const summary = () => root.querySelector('[data-testid="queue-summary"]')?.textContent ?? '';
    expect(summary()).toContain('في الانتظار 2');
    await pressKey('F1');
    expect(summary()).toContain('في الانتظار 1');
    expect(summary()).toContain('في الغرف 1');
    expect(summary()).toContain('انتهى 10');
  });
});

describe('newestCards', () => {
  it('keeps a held card newer than the read, and takes the read otherwise', () => {
    const held = today({ cards: [called] });
    expect(newestCards(today(), held).cards[0]?.version).toBe(8);
    const later = today({ cards: [samerCard({ version: 9 })] });
    expect(newestCards(later, held).cards[0]?.version).toBe(9);
    expect(newestCards(today(), undefined).cards[0]?.version).toBe(7);
  });
});

describe('this PC’s screen window', () => {
  it('is «مغلقة» until it says hello, and «فتح النافذة» opens it', async () => {
    const opened = vi.spyOn(window, 'open').mockReturnValue(null);
    const root = await openBoard(boardApi());
    const strip = root.querySelector<HTMLElement>('[data-testid="queue-screens"]');
    expect(strip?.textContent).toContain('نافذة الاستقبال');
    expect(strip?.textContent).toContain('مغلقة');
    if (!strip) throw new Error('no strip');
    await click(buttonNamed(strip, 'فتح النافذة'));
    expect(opened.mock.calls[0]?.[0]).toMatch(/^\/tv\?local=[0-9a-f-]{36}$/);
  });

  it('a read-only board shows its state without the buttons', async () => {
    const root = await openBoard(boardApi('accountant'));
    const strip = root.querySelector<HTMLElement>('[data-testid="queue-screens"]');
    if (!strip) throw new Error('no strip');
    expect(strip.textContent).toContain('مغلقة');
    expect(hasButton(strip, 'فتح النافذة')).toBe(false);
  });
});
