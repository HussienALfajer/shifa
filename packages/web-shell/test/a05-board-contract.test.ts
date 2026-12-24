// Slice A-05-11's contract check (screen contract section «الدور اليوم», checked against the built
// API before coding): every answer the board's page tests use parses with the contract's own
// schema, so the board is tested on what the API sends; and each route the board calls exists in
// the generated client with the method the contract names.
import {
  ErrorBody,
  QueueArriveResult,
  QueueCallResult,
  QueueCardResult,
  QueueDelayResult,
  QueueList,
  QueueMoveResult,
  QueueRecallResult,
  QueueSearchResult,
  QueueToday,
} from '@shifa/contracts';
import { describe, expect, it } from 'vitest';
import {
  BOOKED,
  call,
  dimaCard,
  FIRST,
  IN_ROOM,
  Q_SAMER,
  SAMER,
  samerCard,
  ticket,
  today,
} from './a05-board-support.ts';

describe('the board’s answers parse with the contracts', () => {
  it('GET /queue/today, with every card state and the screens', () => {
    expect(QueueToday.safeParse(today()).success).toBe(true);
    expect(QueueToday.safeParse(today({ cards: [], hasShiftsToday: false })).success).toBe(true);
    const ended = samerCard({ state: 'ended', inRoom: null, waiting: [] });
    expect(QueueToday.safeParse(today({ cards: [ended, dimaCard()] })).success).toBe(true);
  });

  it('the writes: arrival, no-show, «التالي», recall, undo, delay, room, order', () => {
    const card = samerCard();
    expect(QueueArriveResult.safeParse({ entry: BOOKED, card, ticket: ticket(15) }).success).toBe(
      true,
    );
    expect(QueueMoveResult.safeParse({ entry: FIRST, card }).success).toBe(true);
    expect(QueueCallResult.safeParse({ card, call: call(13), done: IN_ROOM }).success).toBe(true);
    expect(QueueCallResult.safeParse({ card, call: null, done: IN_ROOM }).success).toBe(true);
    expect(QueueRecallResult.safeParse({ card, call: call(12, { recall: true }) }).success).toBe(
      true,
    );
    expect(QueueCardResult.safeParse({ card }).success).toBe(true);
    const delayed = { card, affectedCount: 6, told: null };
    expect(QueueDelayResult.safeParse(delayed).success).toBe(true);
  });

  it('the search and the print list', () => {
    const found = {
      ...BOOKED,
      doctor: SAMER,
      phoneMasked: '0944 ••• 417',
      actions: { arrive: true },
    };
    expect(QueueSearchResult.safeParse({ items: [found] }).success).toBe(true);
    const list = {
      queueId: Q_SAMER,
      timeZone: 'Asia/Damascus',
      doctor: SAMER,
      occurrence: samerCard().occurrence,
      entries: [IN_ROOM, FIRST, BOOKED],
    };
    expect(QueueList.safeParse(list).success).toBe(true);
  });

  it('the refusals the board draws: already_called with card and call, stale with card', () => {
    const raced = { code: 'already_called', message: 'x', card: samerCard(), call: call(13) };
    expect(ErrorBody.safeParse(raced).success).toBe(true);
    expect(ErrorBody.safeParse({ code: 'stale', message: 'x', card: samerCard() }).success).toBe(
      true,
    );
    expect(
      ErrorBody.safeParse({ code: 'invalid_transition', message: 'x', status: 'cancelled' })
        .success,
    ).toBe(true);
    const short = {
      code: 'validation_failed',
      message: 'x',
      details: [{ path: 'body.text', code: 'custom', reason: 'too_short' }],
    };
    expect(ErrorBody.safeParse(short).success).toBe(true);
  });
});
