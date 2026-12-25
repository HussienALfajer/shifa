// Slice A-09-06's contract check: every answer reception's page tests use parses with the contract's
// own schema, so a fixture never says what the server cannot.
import {
  DelayAudience,
  DelayTold,
  FollowUpList,
  MessageHistory,
  NoticeList,
  PhoneClaim,
  ReplyList,
  TaskList,
} from '@shifa/contracts';
import { describe, expect, it } from 'vitest';
import {
  audience,
  claim,
  followUp,
  followUps,
  head,
  history,
  mine,
  notice,
  reply,
  task,
  taskList,
  theirs,
  told,
} from './a09-reception-support.ts';

describe('the fixtures of reception’s messages', () => {
  it.each([
    ['waiting messages', TaskList, taskList([task(), mine(task(31)), theirs(task(32))])],
    ['follow-ups', FollowUpList, followUps([followUp()])],
    ['replies', ReplyList, { items: [reply(), reply(51, { kind: 'late' })] }],
    ['notices', NoticeList, { items: [notice()], nextCursor: null }],
    ['who hears of a delay', DelayAudience, audience()],
    ['what telling began', DelayTold, told()],
    ['a history', MessageHistory, history([head(), head(71, { state: 'manual' })])],
    ['a phone’s code', PhoneClaim, claim()],
  ])('%s', (_, schema, answer) => {
    expect(schema.safeParse(answer).error?.issues).toBeUndefined();
  });
});
