// Slice A-04-07 part 4: «طباعة قائمة اليوم» (improvement 8) as the owner approved `A04Calendar`
// `print` — the dialog (all doctors or one; «رقم الهاتف» off by default and only with
// `appointments.manage`), then the day read again for the sheet (`includePhone` a flag, never a
// phone in the query), one table per doctor with an empty «حضر» column, printed by the browser,
// nothing stored.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { control, must } from './a03-support.ts';
import { buttonIn, radioNamed, textOf } from './a04-book-support.tsx';
import { asked, calendarApi, DAY } from './a04-calendar-support.ts';
import { closePage, openPage } from './a04-detail-support.tsx';
import { OTHER_PATIENT, PATIENT, PHONE, QUEUE_DOCTOR, SLOT_DOCTOR } from './a04-support.ts';
import { click, flush } from './render.tsx';

afterEach(async () => {
  await closePage();
  vi.unstubAllGlobals();
});

const dialog = () => must(document.querySelector<HTMLElement>('[role="dialog"]'), 'print dialog');
const sheet = () =>
  must(document.querySelector<HTMLElement>('[data-testid="print-sheet"]'), 'sheet');

describe('«طباعة قائمة اليوم»', () => {
  it('prints every doctor’s table with «حضر», no phone by default', async () => {
    // happy-dom has no window.print: a stand-in records the call.
    const print = vi.fn();
    vi.stubGlobal('print', print);
    const bench = calendarApi();
    const root = await openPage(bench.api, '/appointments');
    await click(buttonIn(root, 'طباعة قائمة اليوم'));
    expect(textOf(dialog())).toContain('كل الأطباء');
    expect(control<HTMLElement>(dialog(), 'رقم الهاتف').getAttribute('aria-checked')).toBe('false');
    await click(buttonIn(dialog(), 'طباعة'));
    await flush(120);
    expect(asked(bench.api, DAY).at(-1)).not.toContain('includePhone');
    expect(print).toHaveBeenCalledTimes(1);
    const text = textOf(sheet());
    expect(text).toContain('حضر');
    expect(text).toContain(SLOT_DOCTOR.name);
    expect(text).toContain(QUEUE_DOCTOR.name);
    expect(text).toContain(PATIENT.displayName);
    expect(text).toContain(OTHER_PATIENT.displayName);
    expect(text).not.toContain(PHONE);
  });

  it('asks the phones with a flag only when ticked, and one doctor when chosen', async () => {
    vi.stubGlobal('print', vi.fn());
    const bench = calendarApi();
    const root = await openPage(bench.api, '/appointments');
    await click(buttonIn(root, 'طباعة قائمة اليوم'));
    await click(control<HTMLElement>(dialog(), 'رقم الهاتف'));
    await click(radioNamed(dialog(), SLOT_DOCTOR.name));
    await click(buttonIn(dialog(), 'طباعة'));
    await flush(120);
    const query = asked(bench.api, DAY).at(-1) ?? '';
    expect(query).toContain('includePhone=true');
    expect(query).toContain(`doctorId=${SLOT_DOCTOR.memberId}`);
  });

  it('a member without appointments.manage is not offered the phones', async () => {
    const root = await openPage(calendarApi('accountant').api, '/appointments');
    await click(buttonIn(root, 'طباعة قائمة اليوم'));
    expect(textOf(dialog())).not.toContain('رقم الهاتف');
  });
});
