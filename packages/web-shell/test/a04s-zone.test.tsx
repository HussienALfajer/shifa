// The branch's time zone on «الفروع» (slice A-04-08 part 2; drawing `A04BranchZone`; contract rows
// "Branch cards", "The zone field", "Impact", "Save"; criteria 1, 30; gaps 36, 37; improvement
// 36): the zone and the clock on each card, the zone field with its search, the impact before
// saving, the question, and the refusals.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STAMP, zoneApi } from './a04s-setup-support.ts';
import {
  BRANCH,
  BRANCH_NAME,
  must,
  OTHER_BRANCH_NAME,
  open,
  RECEPTION,
  textOf,
} from './a04s-support.ts';
import { atFixtureTime } from './a05o-bench.tsx';
import { cardOf, dialog } from './branches-support.ts';
import { button, click, field, flush, type Rendered, type as typeInto } from './render.tsx';
import { errorAnswer, json } from './support.ts';

let shown: Rendered | undefined;
// The clock stands still: the minute on the screen is the minute the test reads after it.
beforeEach(atFixtureTime);
afterEach(async () => {
  await shown?.unmount();
  shown = undefined;
  vi.useRealTimers();
});

const clock = (zone: string) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(Date.now());
const notice = (kind: string) => document.querySelector(`[data-notice="${kind}"]`);
const PREVIEW = `/api/branches/${BRANCH}/time-zone-preview`;
const PATCH = `/api/branches/${BRANCH}`;

async function edit(api = zoneApi()) {
  shown = await open(api, '/branches');
  await click(button(cardOf(BRANCH_NAME), 'تعديل'));
  await flush(30);
  return api;
}

async function pickZone(typed: string, city: string) {
  const input = field(dialog(), 'المنطقة الزمنية');
  input.focus();
  await typeInto(input, typed);
  await flush(30);
  const found = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((o) =>
    o.textContent.startsWith(city),
  );
  await click(must(found, city));
  await flush(60);
}

describe('the cards (A04BranchZone: cards, readOnly)', () => {
  it('each branch says its zone and the time now there', async () => {
    shown = await open(zoneApi(), '/branches');
    const card = textOf(cardOf(BRANCH_NAME));
    expect(card).toContain('المنطقة الزمنية');
    expect(card).toContain('دمشق (UTC+3)');
    expect(card).toContain('الساعة الآن');
    expect(card).toContain(clock('Asia/Damascus'));
    expect(textOf(cardOf(OTHER_BRANCH_NAME))).toContain('دمشق (UTC+3)');
  });

  it('a support session sees the zone and cannot edit', async () => {
    shown = await open(zoneApi('support'), '/branches');
    expect(textOf(cardOf(BRANCH_NAME))).toContain('دمشق (UTC+3)');
    expect(button(cardOf(BRANCH_NAME), 'تعديل').disabled).toBe(true);
  });
});

describe('the zone field (A04BranchZone: edit, search, same, diff, ask, saved)', () => {
  it('starts on the branch’s zone with the time now there', async () => {
    await edit();
    expect(field(dialog(), 'المنطقة الزمنية').value).toContain('دمشق');
    expect(textOf(dialog())).toContain('الساعة الآن في الفرع');
    expect(textOf(dialog())).toContain(clock('Asia/Damascus'));
  });

  it('another offset: the impact, the question with its counts, then the zone and the stamp', async () => {
    const api = await edit();
    api.answers[PREVIEW] = () =>
      json(200, { offsetDiffers: true, futureCount: 38, outsideHoursCount: 6 });
    await pickZone('بير', 'بيروت');
    expect(api.bodies[PREVIEW]?.at(-1)).toEqual({ timeZone: 'Asia/Beirut' });
    expect(textOf(must(notice('zone-diff')))).toContain('38');
    await click(button(dialog(), 'حفظ'));
    await flush(30);
    const ask = must(document.querySelector<HTMLElement>('[role="alertdialog"]'), 'ask');
    expect(textOf(ask)).toContain(`تغيير منطقة ${BRANCH_NAME} إلى بيروت؟`);
    expect(textOf(ask)).toContain('38');
    expect(textOf(ask)).toContain('6');
    await click(button(ask, 'تغيير المنطقة'));
    await flush(60);
    expect(api.bodies[PATCH]).toEqual([{ timeZone: 'Asia/Beirut', expectedUpdatedAt: STAMP }]);
    expect(textOf(shown?.container ?? document.body)).toContain('بيروت');
  });

  it('the same offset: the info note; no booking changes its hour', async () => {
    const api = await edit();
    await pickZone('إسط', 'إسطنبول');
    expect(api.bodies[PREVIEW]?.at(-1)).toEqual({ timeZone: 'Europe/Istanbul' });
    expect(notice('zone-same')).not.toBeNull();
    expect(notice('zone-diff')).toBeNull();
  });

  it('validation_failed `time_zone`: said under the field', async () => {
    const api = await edit();
    api.answers[PATCH] = () =>
      errorAnswer(400, 'validation_failed', {
        details: [{ path: 'body.timeZone', code: 'custom', reason: 'time_zone' }],
      });
    await pickZone('إسط', 'إسطنبول');
    await click(button(dialog(), 'حفظ'));
    await flush(30);
    await click(
      button(must(document.querySelector<HTMLElement>('[role="alertdialog"]')), 'تغيير المنطقة'),
    );
    await flush(60);
    expect(textOf(dialog())).toContain('هذه المنطقة غير معروفة');
  });

  it('stale: someone saved the branch meanwhile; nothing is saved', async () => {
    const api = await edit();
    api.answers[PATCH] = () =>
      errorAnswer(409, 'stale', {
        stale: { updatedAt: '2026-12-01T08:15:00.000Z', updatedByName: RECEPTION },
      });
    await pickZone('إسط', 'إسطنبول');
    await click(button(dialog(), 'حفظ'));
    await flush(30);
    await click(
      button(must(document.querySelector<HTMLElement>('[role="alertdialog"]')), 'تغيير المنطقة'),
    );
    await flush(60);
    expect(textOf(must(notice('stale')))).toContain(RECEPTION);
  });
});
