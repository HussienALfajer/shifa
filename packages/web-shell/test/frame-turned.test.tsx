// A tablet turned, or a window made narrow and wide again, passes the phone's width while a frame is
// open: what the member was asked or had typed stays (nightly run 52667019148: the browser reports
// such a moment for a full-page picture too, and the question «لم يحضر؟» was gone under the press).
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { control, form, open, patientsApi } from './a03-support.ts';
import { closePage, detailApi, drawer, openDetail, SHOWN } from './a04-detail-support.tsx';
import { ALLOW_NONE, detail } from './a04-support.ts';
import { button, click, flush, type Rendered, type as typeInto } from './render.tsx';

let width = 1440;
const lists = new Set<EventTarget>();
const under = (query: string) => {
  const limit = /max-width: ([\d.]+)rem/.exec(query)?.[1];
  return limit !== undefined && width <= Number(limit) * 16;
};
/** Turned to this width: every media query that listens is told. */
async function turnTo(to: number) {
  await act(async () => {
    width = to;
    for (const list of lists) list.dispatchEvent(new Event('change'));
    await Promise.resolve();
  });
  await flush(40);
}

let shown: Rendered | undefined;
beforeEach(() => {
  width = 1440;
  vi.stubGlobal('matchMedia', (query: string) => {
    const list = new EventTarget();
    lists.add(list);
    return Object.defineProperties(list, {
      media: { value: query },
      matches: { get: () => under(query) },
    });
  });
});
afterEach(async () => {
  await closePage();
  await shown?.unmount();
  shown = undefined;
  lists.clear();
  vi.unstubAllGlobals();
});

describe('a frame turned past the phone’s width and back', () => {
  it.each([
    ['opened on a desktop', 1440, 700],
    ['opened on a phone', 412, 915],
  ])('keeps the question asked in the appointment’s detail: %s', async (_name, from, to) => {
    width = from;
    const allowed = { ...ALLOW_NONE, arrive: true, noShow: true };
    const bench = detailApi('reception', detail(SHOWN, { allowed }));
    if (bench.api.session) bench.api.session.permissions.push('queue.manage');
    await openDetail(bench);
    await click(button(drawer(), 'لم يحضر'));
    expect(button(drawer(), 'تأكيد: لم يحضر')).toBeTruthy();
    await turnTo(to);
    expect(button(drawer(), 'تأكيد: لم يحضر')).toBeTruthy();
    await turnTo(from);
    expect(button(drawer(), 'تأكيد: لم يحضر')).toBeTruthy();
  });

  it.each([
    ['opened on a desktop', 1440, 700],
    ['opened on a phone', 412, 915],
  ])('keeps what was typed of a new patient: %s', async (_name, from, to) => {
    width = from;
    shown = await open(patientsApi(), '/patients');
    await click(button(shown.container, 'مريض جديد'));
    await flush(60);
    await typeInto(control(form(), 'الكنية'), 'الحسن');
    await turnTo(to);
    expect(control(form(), 'الكنية').value).toBe('الحسن');
    await turnTo(from);
    expect(control(form(), 'الكنية').value).toBe('الحسن');
  });
});
