// A-04-08 part 1 review: the API's 400 paths (`body.…`) on the exception form, an edit's own
// preview route (B2), `shift_overlap` on an extra shift, `stale` and no connection on the removal
// and on the scheduled change's cancel, an extra shift that keeps the week's step, and the error
// envelopes the screens read checked against the contract.
import { ErrorEnvelope } from '@shifa/contracts';
import { afterEach, describe, expect, it } from 'vitest';
import {
  callsTo,
  day,
  exception,
  goOffline,
  must,
  OTHER_BRANCH,
  OTHER_BRANCH_NAME,
  open,
  RECEPTION,
  SAMER,
  schedule,
  settingsApi,
  textOf,
} from './a04s-support.ts';
import { click, flush, type Rendered } from './render.tsx';
import { errorAnswer, json } from './support.ts';

let shown: Rendered | undefined;
afterEach(async () => {
  await shown?.unmount();
  shown = undefined;
});

const PAGE = '/settings/scheduling/exceptions';
const button = (root: ParentNode, words: string) =>
  must(
    [...root.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent.trim() === words || b.getAttribute('aria-label') === words,
    ),
    `button ${words}`,
  );
const form = () =>
  must(document.querySelector<HTMLElement>('[data-testid="exception-form"]'), 'form');
const notice = (kind: string) => document.querySelector(`[data-notice="${kind}"]`);
const STALE = { stale: { updatedAt: '2026-12-01T08:15:00.000Z', updatedByName: RECEPTION } };
const OVERLAP = {
  shiftOverlap: {
    weekday: 2,
    start: '17:00',
    end: '20:00',
    otherBranchId: OTHER_BRANCH,
    otherBranchName: OTHER_BRANCH_NAME,
    otherStart: '16:00',
    otherEnd: '19:00',
  },
};

describe('the exception form against the API’s answers', () => {
  it('a 400 on `body.from` (effective_date) and `body.to` (range) lands on the date fields', async () => {
    const api = settingsApi('receptionist');
    api.answers['/api/scheduling/exceptions'] = (body) =>
      body === undefined
        ? json(200, { timeZone: 'Asia/Damascus', items: [], total: 0 })
        : errorAnswer(400, 'validation_failed', {
            details: [
              { path: 'body.from', code: 'custom', reason: 'effective_date' },
              { path: 'body.to', code: 'custom', reason: 'range' },
            ],
          });
    shown = await open(api, PAGE);
    await click(button(shown.container, 'إجازة'));
    await flush(40);
    await click(button(form(), 'حفظ الإجازة'));
    await flush(40);
    expect(textOf(form())).toContain('اختر اليوم أو بعده');
    expect(textOf(form())).toContain('التاريخ أو الوقت خارج المدى');
  });

  it('an edit previews with its own route and the stored stamp, never the add’s', async () => {
    const api = settingsApi('receptionist');
    const item = exception(1);
    let sent: unknown;
    api.answers[`/api/scheduling/exceptions/${item.id}/preview`] = (body) => {
      sent = body;
      return json(200, { affectedCount: 0, items: [], inactive: false });
    };
    shown = await open(api, PAGE);
    await click(must(shown.container.querySelector<HTMLElement>('[aria-label^="تعديل"]')));
    await flush(80);
    expect(callsTo(api, 'POST', `/scheduling/exceptions/${item.id}/preview`)).toBe(1);
    expect(callsTo(api, 'POST', '/scheduling/exceptions/preview')).toBe(0);
    expect(sent).toMatchObject({ expectedUpdatedAt: item.updatedAt, from: item.from });
    expect(textOf(form())).toContain('لا مواعيد تتأثر');
  });

  it('shift_overlap on an extra shift names the other branch and its times', async () => {
    const api = settingsApi('owner');
    api.answers['/api/scheduling/exceptions'] = (body) =>
      body === undefined
        ? json(200, { timeZone: 'Asia/Damascus', items: [], total: 0 })
        : errorAnswer(409, 'shift_overlap', OVERLAP);
    shown = await open(api, PAGE);
    await click(button(shown.container, 'فترة إضافية'));
    await flush(40);
    await click(button(form(), 'حفظ الفترة'));
    await flush(40);
    const callout = textOf(must(notice('overlap')));
    expect(callout).toContain(OTHER_BRANCH_NAME);
    expect(callout).toContain('16:00–19:00');
  });

  it('a new extra shift keeps the doctor’s week step (null), unless one is chosen', async () => {
    const api = settingsApi('owner');
    shown = await open(api, PAGE);
    await click(button(shown.container, 'فترة إضافية'));
    await flush(40);
    expect(textOf(form())).toContain('كخطوة أسبوعه');
    await click(button(form(), 'حفظ الفترة'));
    await flush(40);
    const body = must(api.bodies['/api/scheduling/exceptions']?.[0]) as Record<string, unknown>;
    expect(body).toMatchObject({ kind: 'extra', mode: 'slot', stepMinutes: null, capacity: null });
  });
});

describe('stale and offline on the removal and the cancel', () => {
  it('a removal refused as stale says who changed it; nothing is removed', async () => {
    const api = settingsApi('receptionist');
    const item = exception(1);
    api.answers[`/api/scheduling/exceptions/${item.id}`] = () => errorAnswer(409, 'stale', STALE);
    shown = await open(api, PAGE);
    await click(must(shown.container.querySelector<HTMLElement>('[aria-label^="حذف"]')));
    await flush(20);
    await click(button(document.body, 'حذف'));
    await flush(60);
    expect(textOf(must(notice('stale')))).toContain(RECEPTION);
    expect(notice('removed')).toBeNull();
  });

  it('a removal offline sends nothing', async () => {
    const api = settingsApi('receptionist');
    const item = exception(1);
    shown = await open(api, PAGE);
    await click(must(shown.container.querySelector<HTMLElement>('[aria-label^="حذف"]')));
    await flush(20);
    const back = await goOffline();
    try {
      await click(button(document.body, 'حذف'));
      await flush(60);
      expect(notice('offline')).not.toBeNull();
      expect(callsTo(api, 'DELETE', `/scheduling/exceptions/${item.id}`)).toBe(0);
    } finally {
      await back();
    }
  });

  it('the scheduled change’s cancel: stale says who; offline sends nothing', async () => {
    const api = settingsApi('owner');
    const pending = { effectiveFrom: day(30), effectiveUntil: null, shifts: [] };
    api.answers[`/api/scheduling/schedules/${SAMER.memberId}`] = () =>
      json(200, schedule({ pending }));
    api.answers[`/api/scheduling/schedules/${SAMER.memberId}/pending`] = () =>
      errorAnswer(409, 'stale', STALE);
    shown = await open(api, '/settings/scheduling/hours');
    await click(button(shown.container, 'إلغاء التغيير المجدول'));
    await flush(40);
    expect(textOf(must(notice('stale')))).toContain(RECEPTION);
    const back = await goOffline();
    try {
      await click(button(shown.container, 'إلغاء التغيير المجدول'));
      await flush(40);
      expect(notice('offline')).not.toBeNull();
      expect(callsTo(api, 'DELETE', `/scheduling/schedules/${SAMER.memberId}/pending`)).toBe(1);
    } finally {
      await back();
    }
  });
});

describe('the error envelopes the screens read', () => {
  it.each([
    [
      'validation_failed',
      { details: [{ path: 'body.shifts.0.end', code: 'custom', reason: 'shorter_than_step' }] },
    ],
    ['stale', STALE],
    ['shift_overlap', OVERLAP],
    ['exception_overlap', {}],
    ['exception_past', {}],
  ])('%s parses with ErrorEnvelope', (code, extra) => {
    expect(ErrorEnvelope.safeParse({ error: { code, message: 'Error', ...extra } }).success).toBe(
      true,
    );
  });
});
