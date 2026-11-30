// SlotPicker (A-04-01, sheet A04SheetSlotPicker approved by the owner 2026-11-30): the free starts
// of one doctor, type and date, laid flat in the booking form (Time Input's slot grid, OD-70 B,
// OD-73), grouped by part of the day. One radio group: one Tab stop, arrows move and choose in
// reading order, Enter or Space chooses. States: free, chosen (brand colour, heavier), taken
// (offered for «حجز إضافي», dashed and named so), gone (taken meanwhile: struck through, skipped,
// never chosen). «أقرب وقت متاح» above. In queue mode the shifts of the date with a fill bar,
// «الرقم التالي 13 · ~18:36», or «ممتلئ» (not chosen). Loading and empty with an action.
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  arrows,
  expectAxeClean,
  expectFocusRing,
  renderDir,
  tokenColor,
} from '../../test/support/index.ts';
import { SlotPicker, type SlotPickerShift, type SlotPickerSlot } from './slot-picker.tsx';

const DIRS = ['rtl', 'ltr'] as const;
const TIMES = ['09:15', '09:30', '09:45', '10:15', '10:30', '12:00', '12:15', '17:30'];
const FREE: SlotPickerSlot[] = TIMES.map((time) => ({ time }));
const SHIFTS: SlotPickerShift[] = [
  {
    id: 'wed',
    title: 'الأربعاء 2 كانون الأول · 17:00–21:00',
    sub: 'دور مسائي · 12 من 30 محجوز',
    taken: 12,
    capacity: 30,
    next: 13,
    eta: '18:36',
  },
  {
    id: 'mon',
    title: 'الاثنين 7 كانون الأول · 17:00–21:00',
    sub: 'دور مسائي · 30 من 30 محجوز',
    taken: 30,
    capacity: 30,
  },
];

const poll = (fn: () => unknown, message: string) => expect.poll(fn, { timeout: 500, message });

function Slots({
  slots = FREE,
  start = null,
  onChange,
}: {
  slots?: SlotPickerSlot[];
  start?: string | null;
  onChange?: (v: string) => void;
}) {
  const [value, setValue] = useState<string | null>(start);
  return (
    <SlotPicker
      slots={slots}
      value={value}
      meta="20 د · كل 15 د"
      onValueChange={(v) => {
        setValue(v);
        onChange?.(v);
      }}
    />
  );
}

describe.each(DIRS)('SlotPicker in %s', (dir) => {
  const rtl = dir === 'rtl';
  const radio = (name: string) =>
    document.querySelector<HTMLElement>(`[role="radio"][aria-label="${name}"]`) ??
    (() => {
      throw new Error(`no radio ${name}`);
    })();

  it('is one named radio group, the times grouped by part of the day', async () => {
    const screen = await renderDir(<Slots />, { dir });
    const name = rtl ? 'الأوقات المتاحة' : 'Free times';
    const groups = screen.getByRole('radiogroup').all();
    expect(groups).toHaveLength(1);
    expect(screen.getByRole('radiogroup', { name }).element()).toBeTruthy();
    const within = screen.getByRole('radiogroup', { name }).element();
    const parts = [...within.querySelectorAll('[role="group"]')].map((g) =>
      g.getAttribute('aria-label'),
    );
    expect(parts).toEqual(
      rtl ? ['صباحاً', 'بعد الظهر', 'مساءً'] : ['Morning', 'Afternoon', 'Evening'],
    );
    expect(document.querySelectorAll('[role="radio"]')).toHaveLength(TIMES.length);
    expect(radio('09:15').textContent).toBe('09:15');
    // Written left to right inside its button; the button itself keeps the page's direction, so
    // the arrows follow the reading direction.
    expect(radio('09:15').querySelector('[dir="ltr"]')?.textContent).toBe('09:15');
    expect(document.body.textContent).toContain('20 د · كل 15 د');
    await screen.unmount();
  });

  it('has one Tab stop; arrows move and choose in reading order', async () => {
    const onChange = vi.fn();
    const screen = await renderDir(<Slots start="09:30" onChange={onChange} />, { dir });
    await userEvent.tab();
    expect(document.activeElement).toBe(radio('09:30'));
    await expectFocusRing(radio('09:30'));
    const { forward, backward } = arrows(dir);
    await userEvent.keyboard(`{${forward}}`);
    await poll(() => document.activeElement, 'forward').toBe(radio('09:45'));
    expect(onChange).toHaveBeenLastCalledWith('09:45');
    await userEvent.keyboard(`{${backward}}`);
    await poll(() => document.activeElement, 'back').toBe(radio('09:30'));
    await userEvent.tab();
    expect(screen.getByRole('radiogroup').element().contains(document.activeElement)).toBe(false);
    await screen.unmount();
  });

  it('marks the chosen time in the brand colour and heavier', async () => {
    const screen = await renderDir(<Slots start="10:15" />, { dir });
    const on = radio('10:15');
    const off = radio('10:30');
    expect(on.getAttribute('aria-checked')).toBe('true');
    expect(getComputedStyle(on).backgroundColor).toBe(
      tokenColor('--shifa-color-brand-primary', on),
    );
    expect(Number(getComputedStyle(on).fontWeight)).toBeGreaterThan(
      Number(getComputedStyle(off).fontWeight),
    );
    await screen.unmount();
  });

  it('a taken time (overbooking) is offered, dashed and named so', async () => {
    const onChange = vi.fn();
    const slots = FREE.map((s) => (s.time === '09:45' ? { ...s, state: 'taken' as const } : s));
    const screen = await renderDir(<Slots slots={slots} onChange={onChange} />, { dir });
    const name = rtl ? '09:45، محجوز: حجز إضافي' : '09:45, booked: extra booking';
    const taken = radio(name);
    expect(getComputedStyle(taken).borderTopStyle).toBe('dashed');
    await userEvent.click(taken);
    expect(onChange).toHaveBeenCalledWith('09:45');
    await screen.unmount();
  });

  it('a gone time is struck through, skipped by the arrows and never chosen', async () => {
    const onChange = vi.fn();
    const slots = FREE.map((s) => (s.time === '09:45' ? { ...s, state: 'gone' as const } : s));
    const screen = await renderDir(<Slots slots={slots} start="09:30" onChange={onChange} />, {
      dir,
    });
    const name = rtl ? '09:45، حُجز للتو' : '09:45, just taken';
    const gone = radio(name);
    expect(getComputedStyle(gone).textDecorationLine).toContain('line-through');
    await userEvent.click(gone, { force: true });
    expect(onChange).not.toHaveBeenCalled();
    radio('09:30').focus();
    await userEvent.keyboard(`{${arrows(dir).forward}}`);
    await poll(() => document.activeElement, 'past the gone time').toBe(radio('10:15'));
    await screen.unmount();
  });

  it('offers «أقرب وقت متاح» and the foot line', async () => {
    const onEarliest = vi.fn();
    const screen = await renderDir(
      <SlotPicker
        slots={FREE}
        earliest={{ label: 'أقرب وقت متاح: اليوم 09:15', onClick: onEarliest }}
        foot="الأوقات بتوقيت دمشق."
      />,
      { dir },
    );
    await userEvent.click(screen.getByRole('button', { name: 'أقرب وقت متاح: اليوم 09:15' }));
    expect(onEarliest).toHaveBeenCalledOnce();
    expect(document.body.textContent).toContain('الأوقات بتوقيت دمشق.');
    await screen.unmount();
  });

  it('queue mode: shifts with the next number and its time, a full shift not chosen', async () => {
    const onChange = vi.fn();
    const screen = await renderDir(
      <SlotPicker mode="queue" shifts={SHIFTS} onValueChange={onChange} />,
      { dir },
    );
    const name = rtl ? 'أدوار هذا اليوم' : 'Queue shifts';
    expect(screen.getByRole('radiogroup', { name }).element()).toBeTruthy();
    const [wed, mon] = [...document.querySelectorAll<HTMLElement>('[role="radio"]')];
    if (wed === undefined || mon === undefined) throw new Error('two shifts');
    expect(wed.textContent).toContain(rtl ? 'الرقم التالي' : 'Next number');
    expect(wed.textContent).toContain('13');
    expect(wed.textContent).toContain('~18:36');
    expect(mon.textContent).toContain(rtl ? 'ممتلئ' : 'Full');
    await userEvent.click(mon, { force: true });
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.click(wed);
    expect(onChange).toHaveBeenCalledWith('wed');
    expect(wed.getAttribute('aria-checked')).toBe('true');
    await screen.unmount();
  });

  it('loading is busy with a placeholder; empty shows its title and action', async () => {
    const screen = await renderDir(<SlotPicker slots={[]} loading />, { dir });
    expect(screen.getByRole('group').first().element().getAttribute('aria-busy')).toBe('true');
    expect(document.querySelectorAll('[role="radio"]')).toHaveLength(0);
    await screen.unmount();
    const onNext = vi.fn();
    const second = await renderDir(
      <SlotPicker
        slots={[]}
        empty={{
          title: 'لا وقت متاحًا يوم الخميس 3 كانون الأول',
          description: 'أقرب يوم متاح: السبت 5 كانون الأول، 8 أوقات.',
          action: { label: 'السبت 5 كانون الأول', onClick: onNext },
        }}
      />,
      { dir },
    );
    expect(document.body.textContent).toContain('لا وقت متاحًا يوم الخميس 3 كانون الأول');
    await userEvent.click(second.getByRole('button', { name: 'السبت 5 كانون الأول' }));
    expect(onNext).toHaveBeenCalledOnce();
    await second.unmount();
  });

  it('is clean under axe, light and dark, in both modes', async () => {
    for (const theme of ['light', 'dark'] as const) {
      const slots = FREE.map((s, i) =>
        i === 1
          ? { ...s, state: 'taken' as const }
          : i === 2
            ? { ...s, state: 'gone' as const }
            : s,
      );
      const screen = await renderDir(<Slots slots={slots} start="10:15" />, { dir, theme });
      await expectAxeClean(document.body);
      await screen.unmount();
      const queue = await renderDir(<SlotPicker mode="queue" shifts={SHIFTS} />, { dir, theme });
      await expectAxeClean(document.body);
      await queue.unmount();
    }
  });
});
