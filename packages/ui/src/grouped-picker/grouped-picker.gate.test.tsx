// RTL gate (slice A-07-10 checkpoint 2): GroupedPicker in Arabic RTL and English LTR. The arrows,
// Home and End move the active option across the groups while focus stays in the field; Enter picks
// it; the free-text row comes last and is never active by itself; Escape clears the search, then
// closes the dialog around it; the matched part is bold; loading and no result are said in words;
// axe is clean.
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { expectAxeClean, renderDir } from '../../test/support/index.ts';
import { Dialog, DialogContent, DialogTrigger } from '../dialog/dialog.tsx';
import {
  GroupedPicker,
  type GroupedPickerGroup,
  type GroupedPickerProps,
} from './grouped-picker.tsx';

const DIRS = ['rtl', 'ltr'] as const;
const poll = (fn: () => unknown, message: string) => expect.poll(fn, { timeout: 1500, message });

const GROUPS: GroupedPickerGroup[] = [
  {
    id: 'mine',
    title: 'تشخيصاتي',
    options: [
      {
        value: 'J02.9',
        label: 'التهاب البلعوم الحاد',
        match: [{ start: 0, end: 13 }],
        code: 'J02.9',
        latin: 'Acute pharyngitis',
        badges: [{ label: 'مفضلتي', tone: 'brand' }],
      },
      {
        value: 'J03.9',
        label: 'التهاب اللوزتين الحاد',
        disabled: true,
        disabledReason: 'موجود في الزيارة',
      },
    ],
  },
  { id: 'none', title: 'فارغة', options: [] },
  {
    id: 'icd',
    title: 'ICD-10',
    options: [
      { value: 'J02.9', label: 'التهاب البلعوم الحاد', code: 'J02.9' },
      { value: 'J02.0', label: 'التهاب البلعوم العقدي', code: 'J02.0' },
    ],
  },
];

function Picker(props: Partial<GroupedPickerProps>) {
  const [query, setQuery] = useState(props.query ?? '');
  return (
    <GroupedPicker
      label="ابحث"
      groups={GROUPS}
      onSelect={() => undefined}
      {...props}
      query={query}
      onQueryChange={(next) => {
        setQuery(next);
        props.onQueryChange?.(next);
      }}
    />
  );
}

async function setup(dir: 'rtl' | 'ltr', props: Partial<GroupedPickerProps> = {}) {
  const onSelect = vi.fn();
  const onFree = vi.fn();
  const screen = await renderDir(
    <Picker
      onSelect={onSelect}
      freeText={{ label: 'أضف «التهاب» نصًا حرًا', onSelect: onFree }}
      {...props}
    />,
    { dir },
  );
  const input = screen.getByRole('combobox', { name: 'ابحث' }).element() as HTMLInputElement;
  const active = () => {
    const id = input.getAttribute('aria-activedescendant');
    return id === null ? null : (document.getElementById(id)?.textContent ?? 'missing');
  };
  return { screen, input, active, onSelect, onFree };
}

describe.each(DIRS)('GroupedPicker gate in %s', (dir) => {
  it('names each group once and leaves an empty one out', async () => {
    const { screen } = await setup(dir);
    await expect.element(screen.getByRole('group', { name: 'تشخيصاتي' })).toBeInTheDocument();
    await expect.element(screen.getByRole('group', { name: 'ICD-10' })).toBeInTheDocument();
    expect(screen.container.textContent).not.toContain('فارغة');
    expect(screen.getByRole('option').elements()).toHaveLength(5);
  });

  it('nothing is active before a search; the first match is after one', async () => {
    const { input, active } = await setup(dir);
    expect(active()).toBeNull();
    await userEvent.type(input, 'التهاب');
    await poll(active, 'the first match').toContain('التهاب البلعوم الحاد');
  });

  it('the arrows cross the groups, skip a disabled option and reach the free text last', async () => {
    const { input, active, onSelect, onFree } = await setup(dir);
    input.focus();
    await userEvent.keyboard('{ArrowDown}');
    await poll(active, 'first').toContain('مفضلتي');
    await userEvent.keyboard('{ArrowDown}');
    await poll(active, 'the next group').toBe('التهاب البلعوم الحادJ02.9');
    await userEvent.keyboard('{Enter}');
    expect(onSelect).toHaveBeenLastCalledWith('J02.9', 'icd');
    await userEvent.keyboard('{End}');
    await poll(active, 'the last row').toContain('نصًا حرًا');
    await userEvent.keyboard('{Enter}');
    expect(onFree).toHaveBeenCalledTimes(1);
    await userEvent.keyboard('{ArrowUp}');
    await poll(active, 'before it').toContain('J02.0');
    await userEvent.keyboard('{Home}');
    await poll(active, 'the first').toContain('مفضلتي');
    expect(document.activeElement).toBe(input);
  });

  it('a press picks an option; a disabled one says why and does nothing', async () => {
    const { screen, onSelect } = await setup(dir);
    await userEvent.click(screen.getByRole('option', { name: /العقدي/ }));
    expect(onSelect).toHaveBeenLastCalledWith('J02.0', 'icd');
    const off = screen.getByRole('option', { name: /اللوزتين/ });
    await expect.element(off).toHaveAttribute('aria-disabled', 'true');
    expect(off.element().textContent).toContain('موجود في الزيارة');
    await userEvent.click(off, { force: true });
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('the matched part is bold, not coloured', async () => {
    const { screen } = await setup(dir);
    const hit = screen.container.querySelector('strong');
    expect(hit?.textContent).toBe('التهاب البلعو');
    const style = getComputedStyle(hit as Element);
    expect(Number(style.fontWeight)).toBeGreaterThanOrEqual(700);
    expect(style.color).toBe(getComputedStyle(hit?.parentElement as Element).color);
  });

  it('no result: says so, and Enter adds no free text by itself', async () => {
    const { screen, input, active, onFree } = await setup(dir, { groups: [], query: 'xyz' });
    await expect
      .element(screen.getByText(dir === 'rtl' ? 'لا نتيجة' : 'No results', { exact: true }).first())
      .toBeInTheDocument();
    input.focus();
    await userEvent.keyboard('{Enter}');
    expect(onFree).not.toHaveBeenCalled();
    await userEvent.keyboard('{ArrowDown}');
    await poll(active, 'reached with an arrow').toContain('نصًا حرًا');
    await userEvent.keyboard('{Enter}');
    expect(onFree).toHaveBeenCalledTimes(1);
  });

  it('loading: a named skeleton, nothing to pick', async () => {
    const { screen, input, active, onSelect } = await setup(dir, { loading: true, query: 'الت' });
    await expect
      .element(screen.getByRole('status', { name: dir === 'rtl' ? 'جارٍ البحث' : 'Searching' }))
      .toBeInTheDocument();
    input.focus();
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(active()).toBeNull();
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('says «no results» only for a search that ran', async () => {
    const none = dir === 'rtl' ? 'لا نتيجة' : 'No results';
    const ran = await setup(dir, { groups: [], query: 'كلمة' });
    expect(ran.screen.container.textContent).toContain(none);
    await ran.screen.unmount();
    const { screen } = await setup(dir, { groups: [], query: 'كلمة', emptyState: null });
    expect(screen.container.textContent).toContain('أضف «التهاب» نصًا حرًا');
    expect(screen.container.textContent).not.toContain(none);
    expect(screen.container.querySelector('span[role="status"]')?.textContent).toBe('');
  });

  it('says how many results a search found', async () => {
    const { screen, input } = await setup(dir);
    await userEvent.type(input, 'الت');
    const status = () =>
      [...screen.container.querySelectorAll('[role="status"]')].map((s) => s.textContent).join('');
    await poll(status, 'the count').toContain(dir === 'rtl' ? '4 نتائج' : '4 results');
  });

  it('in a dialog, Escape clears the search, then closes', async () => {
    const screen = await renderDir(
      <Dialog>
        <DialogTrigger>إضافة تشخيص</DialogTrigger>
        <DialogContent title="إضافة تشخيص">
          <Picker />
        </DialogContent>
      </Dialog>,
      { dir },
    );
    await userEvent.click(screen.getByRole('button', { name: 'إضافة تشخيص' }));
    const input = screen.getByRole('combobox', { name: 'ابحث' });
    await userEvent.type(input, 'الت');
    await userEvent.keyboard('{Escape}');
    await poll(() => (input.element() as HTMLInputElement).value, 'cleared').toBe('');
    expect(screen.getByRole('dialog').elements()).toHaveLength(1);
    await userEvent.keyboard('{Escape}');
    await poll(() => screen.getByRole('dialog').elements().length, 'closed').toBe(0);
  });

  it('has no axe violations', async () => {
    const { screen, input } = await setup(dir);
    await expectAxeClean(screen.container);
    await userEvent.type(input, 'الت');
    await expectAxeClean(screen.container);
  });
});
