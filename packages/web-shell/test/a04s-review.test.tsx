// A-04-08 part 1 review: the API's 400 paths (`body.…`) on the exception form, an edit's own
// preview route (B2), `shift_overlap` on an extra shift, `stale` and no connection on the removal
// and on the scheduled change's cancel, an extra shift that keeps the week's step, and the error
// envelopes the screens read checked against the contract.
import {
  ErrorEnvelope,
  ExceptionPreview,
  schedulingExceptionEditPreview,
  UpdateScheduleExceptionRequest,
} from '@shifa/contracts';
import { afterEach, describe, expect, it } from 'vitest';
import { draftFrom, updateBody } from '../src/scheduling/exceptions/exception-draft.ts';
import {
  callsTo,
  day,
  exception,
  goOffline,
  LINA,
  must,
  OTHER_BRANCH,
  OTHER_BRANCH_NAME,
  open,
  RECEPTION,
  SAMER,
  schedule,
  settingsApi,
  TODAY,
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
    expect(textOf(form())).toContain('لا مواعيد جديدة تتأثر بهذا التعديل');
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

describe('second review: the edit preview row, dates and the doctor list', () => {
  it('contract row: POST /scheduling/exceptions/:id/preview takes the edit body', () => {
    expect(`${schedulingExceptionEditPreview.method} ${schedulingExceptionEditPreview.path}`).toBe(
      'POST /scheduling/exceptions/:id/preview',
    );
    const item = exception(1);
    const body = updateBody(draftFrom(item, null), item.updatedAt);
    expect(UpdateScheduleExceptionRequest.safeParse(body).success).toBe(true);
    expect(
      ExceptionPreview.safeParse({ affectedCount: 0, items: [], inactive: true }).success,
    ).toBe(true);
  });

  it('«أضافها» names the day in the branch’s zone, not UTC’s', async () => {
    const api = settingsApi('receptionist');
    // 22:30 UTC on 1 December is 01:30 on 2 December in Damascus.
    const late = exception(1, { createdAt: '2026-12-01T22:30:00.000Z' });
    api.answers['/api/scheduling/exceptions'] = () =>
      json(200, { timeZone: 'Asia/Damascus', items: [late], total: 1 });
    shown = await open(api, PAGE);
    expect(textOf(shown.container)).toMatch(/2\/12/);
    expect(textOf(shown.container)).not.toMatch(/ 1\/12/);
  });

  it('the scheduled badge names the day without this year; another doctor opens their week', async () => {
    const api = settingsApi('owner');
    const lina = schedule({ memberId: LINA.memberId, otherBranches: [] });
    api.answers[`/api/scheduling/schedules/${LINA.memberId}`] = () => json(200, lina);
    shown = await open(api, '/settings/scheduling/hours');
    const pending = day(30);
    const [y, m, d] = pending.split('-');
    const sameYear = pending.slice(0, 4) === TODAY.slice(0, 4);
    const expected = `${String(Number(d))}/${String(Number(m))}${sameYear ? '' : `/${String(y)}`}`;
    expect(textOf(shown.container)).toContain(`مجدول ${expected}`);
    const row = must(
      [...shown.container.querySelectorAll<HTMLElement>('a')].find((a) =>
        a.textContent.includes(LINA.name),
      ),
      LINA.name,
    );
    await click(row);
    await flush(60);
    expect(callsTo(api, 'GET', `/scheduling/schedules/${LINA.memberId}`)).toBe(1);
    expect(textOf(shown.container)).toContain(`${LINA.name} · `);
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
