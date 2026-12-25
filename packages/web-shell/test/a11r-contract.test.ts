// Slice A-11a-05's contract check: every answer its page tests use parses with the contract's own
// schema, so a fixture never says what the server cannot.
import {
  AppointmentDetail,
  NoticeList,
  OnlineRequestList,
  PatientChart,
  SimilarCharts,
} from '@shifa/contracts';
import { describe, expect, it } from 'vitest';
import { chart } from './a03-support.ts';
import { notice } from './a09-reception-support.ts';
import { ago } from './a09-support.ts';
import { alike, charts, onlineDetail, request } from './a11r-support.ts';

describe('the fixtures of online requests', () => {
  it.each([
    [
      'requests',
      OnlineRequestList,
      {
        items: [request(), alike(), request(12, { kind: 'move', from: ago(10) })],
        nextCursor: null,
      },
    ],
    ['two charts', SimilarCharts, charts()],
    ['the detail', AppointmentDetail, onlineDetail()],
    [
      'the chart',
      PatientChart,
      chart({
        origin: 'online',
        similar: charts().existing,
        onlineBlocked: { at: ago(5), byName: null },
      }),
    ],
    [
      'notices',
      NoticeList,
      {
        items: [notice(80, { kind: 'online_booking' }), notice(81, { kind: 'licence_ending' })],
        nextCursor: null,
      },
    ],
  ])('%s', (_, schema, answer) => {
    expect(schema.safeParse(answer).error?.issues).toBeUndefined();
  });
});
