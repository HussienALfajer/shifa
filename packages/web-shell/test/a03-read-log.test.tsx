// Slice A-03-10: «من فتح هذا الملف», the owner's full log, as the owner approved `A03ReadLog` on
// 2026-11-27 (criteria 19, 33, 36 on screen): opened from the chart's card «السجل كاملًا», a
// DataTable of 50 a page with the Pagination, «مع الحقول الحساسة», «الدعم الفني» with its count
// (improvement 6); states none yet (safety), error and a support session reading it.
import { afterEach, describe, expect, it } from 'vitest';
import { lastQuery, queries, readPage } from './a03-owner-support.ts';
import {
  ALLOWED_ALL,
  chart,
  ID,
  must,
  open,
  patientsApi,
  sessionAs,
  textOf,
} from './a03-support.ts';
import { button, click, flush, type Rendered } from './render.tsx';
import { json } from './support.ts';

let shown: Rendered | undefined;
afterEach(async () => {
  await shown?.unmount();
  shown = undefined;
});

const LOG = `/patients/${ID(43)}/reads`;
const API = `/api${LOG}`;

function logApi(role: 'owner' | 'support' | 'receptionist' = 'owner') {
  const api = patientsApi(role);
  const seen = queries(api);
  api.answers[API] = () => {
    const q = lastQuery(api, seen, '/reads');
    const page = Number(q.get('page') ?? '1');
    if (q.get('pageSize') !== '50') return json(200, readPage(1, 127));
    return json(200, readPage(page, 127, q.get('support') === 'only'));
  };
  return { api, seen };
}

// The DataTable is a virtualised `role="grid"` (only rows in view are drawn): the page's rows are
// counted by the Pagination's summary, or by the grid's `aria-rowcount` (rows and the header).
const table = (page: HTMLElement) =>
  must(page.querySelector<HTMLElement>('[role="grid"][aria-label="من فتح هذا الملف"]'), 'grid');
const row = (page: HTMLElement, index: number) =>
  must(table(page).querySelector<HTMLElement>(`[role="row"][aria-rowindex="${String(index)}"]`));

describe('«من فتح هذا الملف» (A03ReadLog)', () => {
  it('the chart’s card opens the full log', async () => {
    const { api } = logApi();
    shown = await open(api, `/patients/${ID(43)}`);
    const link = must(shown.container.querySelector(`a[href="${LOG}"]`), 'السجل كاملًا');
    expect(link.textContent).toContain('السجل كاملًا');
  });

  it('lists 50 a page, newest first, with the columns and «مع الحقول الحساسة»', async () => {
    const { api, seen } = logApi();
    shown = await open(api, LOG);
    const page = shown.container;
    const q = lastQuery(api, seen, '/reads');
    expect(q.get('page')).toBe('1');
    expect(q.get('pageSize')).toBe('50');
    expect(q.get('support')).toBeNull();
    expect(page.querySelector('h1')?.textContent).toBe('من فتح هذا الملف');
    const head = textOf(row(page, 1));
    for (const h of ['من', 'الدور', 'الفرع', 'الوقت', 'مع الحقول الحساسة'])
      expect(head).toContain(h);
    // The drawn rows: role words, the branch, and «نعم» where sensitive fields were shown.
    const drawn = textOf(table(page)).slice(head.length);
    expect(drawn).toContain('نعم');
    expect(drawn).toContain('موظف استقبال');
    expect(drawn).toContain('فرع الشهباء');
    expect(textOf(page)).toContain('عرض 1–50 من 127');
    // No chart read on this page (each read is audited).
    expect(api.calls).not.toContain(`GET /api/patients/${ID(43)}`);
  });

  it('the Pagination asks for the next page', async () => {
    const { api, seen } = logApi();
    shown = await open(api, LOG);
    const nav = must(shown.container.querySelector<HTMLElement>('nav[aria-label="صفحات السجل"]'));
    await click(button(nav, 'الصفحة التالية'));
    await flush(30);
    await click(button(nav, 'الصفحة التالية'));
    await flush(30);
    expect(lastQuery(api, seen, '/reads').get('page')).toBe('3');
    expect(textOf(shown.container)).toContain('عرض 101–127 من 127');
  });

  it('«الدعم الفني» lists support sessions only, with the counts', async () => {
    const { api, seen } = logApi();
    shown = await open(api, LOG);
    const page = shown.container;
    const filter = must(page.querySelector('[aria-label="من"]'));
    expect(textOf(filter)).toContain('127');
    expect(textOf(filter)).toContain('3');
    const support = [...filter.querySelectorAll<HTMLElement>('[role="radio"], button')].find((b) =>
      b.textContent.includes('الدعم الفني'),
    );
    await click(must(support));
    await flush(30);
    const q = lastQuery(api, seen, '/reads');
    expect(q.get('support')).toBe('only');
    expect(q.get('page')).toBe('1');
    expect(table(page).getAttribute('aria-rowcount')).toBe('4');
    expect(textOf(table(page))).toContain('مريم قدور (الدعم الفني)');
    expect(page.querySelector('nav[aria-label="صفحات السجل"]')).toBeNull();
  });

  it('none yet says so (safety: the owner’s own opening is always there)', async () => {
    const { api } = logApi();
    api.answers[API] = () =>
      json(200, { reads: [], page: 1, pageSize: 50, total: 0, supportTotal: 0 });
    shown = await open(api, LOG);
    expect(textOf(shown.container)).toContain('لا قراءات بعد');
  });

  it('an error offers a retry', async () => {
    const { api } = logApi();
    let fail = true;
    api.answers[API] = () =>
      fail ? json(500, { error: { code: 'internal', message: 'x' } }) : json(200, readPage(1));
    shown = await open(api, LOG);
    expect(textOf(shown.container)).toContain('تعذّر تحميل السجل');
    fail = false;
    await click(button(shown.container, 'إعادة المحاولة'));
    await flush(30);
    expect(textOf(shown.container)).toContain('عرض 1–50 من 127');
  });

  it('a support session reads it, told its own opening is logged', async () => {
    const { api } = logApi('support');
    shown = await open(api, LOG);
    expect(textOf(shown.container)).toContain('فتحك لهذا الملف سُجّل باسمك');
    expect(textOf(shown.container)).toContain('عرض 1–50 من 127');
  });

  it('a member without the log’s permission goes back to the chart', async () => {
    const { api } = logApi('receptionist');
    api.session = sessionAs('receptionist');
    // The chart it lands on, as a receptionist reads it: no read log.
    api.answers[`/api/patients/${ID(43)}`] = () =>
      json(200, chart({ allowed: { ...ALLOWED_ALL, merge: false, readLog: false } }));
    shown = await open(api, LOG);
    await flush(30);
    expect(shown.router.state.location.pathname).toBe(`/patients/${ID(43)}`);
    expect(api.calls).not.toContain(`GET ${API}`);
  });
});
