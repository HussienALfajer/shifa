// RTL gate (slice A-07-10 checkpoint 2): AlertChip and AlertChipList in Arabic RTL and English LTR.
// Every kind has its icon and word beside its colour; critical is the only red; what the patient
// said is dashed and says so; the list puts critical first, never hides one, and opens the rest from
// «+N»; nothing dismisses an alert; axe is clean in both themes.
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  expectAxeClean,
  expectFocusRing,
  renderDir,
  tokenColor,
} from '../../test/support/index.ts';
import { AlertChip, AlertChipList, type AlertChipListItem } from './alert-chip.tsx';

const DIRS = ['rtl', 'ltr'] as const;

function chipOf(container: Element): Element {
  const chip = container.querySelector('[data-alert]');
  if (chip === null) throw new Error('no chip');
  return chip;
}

const ALERTS: AlertChipListItem[] = [
  { id: 'note', kind: 'flagged', severity: 'info', label: 'يخاف من الإبر' },
  { id: 'chronic', kind: 'chronic', severity: 'warning', label: 'ارتفاع ضغط الدم' },
  { id: 'sulfa', kind: 'allergy', severity: 'critical', label: 'سلفا' },
  { id: 'warfarin', kind: 'anticoagulant', severity: 'warning', label: 'وارفارين' },
  { id: 'pregnancy', kind: 'pregnancy', severity: 'info', detail: 'الولادة 03/2027' },
  { id: 'penicillin', kind: 'allergy', severity: 'critical', label: 'بنسلين' },
];

describe.each(DIRS)('AlertChip gate in %s', (dir) => {
  const ar = dir === 'rtl';

  it.each([
    ['allergy', 'critical', 'warning', 'حساسية: بنسلين · شديدة', 'Allergy: بنسلين · severe'],
    ['allergy', 'warning', 'warning', 'حساسية: بنسلين', 'Allergy: بنسلين'],
    ['chronic', 'warning', 'heart-organ', 'مزمن: بنسلين', 'Chronic: بنسلين'],
    ['anticoagulant', 'warning', 'blood-drop', 'مضاد تخثر: بنسلين', 'Anticoagulant: بنسلين'],
    ['flagged', 'info', 'info', 'ملاحظة: بنسلين', 'Note: بنسلين'],
  ] as const)('%s, %s: icon %s, word and colour', async (kind, severity, icon, arabic, english) => {
    const { container } = await renderDir(
      <AlertChip kind={kind} severity={severity} label="بنسلين" />,
      { dir },
    );
    const chip = chipOf(container);
    expect(chip.textContent).toBe(ar ? arabic : english);
    expect(chip.querySelector(`[data-shifa-icon="${icon}"]`)).not.toBeNull();
    expect(getComputedStyle(chip).backgroundColor).toBe(
      tokenColor(`--shifa-color-alert-${severity}-bg`, chip),
    );
  });

  it('the two allergy statements need no label and look unlike each other', async () => {
    const { container } = await renderDir(
      <>
        <AlertChip kind="no_known_allergy" severity="none" detail="03/2025" />
        <AlertChip kind="allergy_not_recorded" severity="none" />
      </>,
      { dir },
    );
    const [known, missing] = [...container.querySelectorAll<HTMLElement>('[data-alert]')];
    expect(known?.textContent).toBe(
      ar ? 'لا حساسية معروفة · 03/2025' : 'No known allergies · 03/2025',
    );
    expect(missing?.textContent).toBe(ar ? 'لم تُسجَّل الحساسية' : 'Allergies not recorded');
    expect(getComputedStyle(known as Element).borderStyle).toBe('solid');
    expect(getComputedStyle(missing as Element).borderStyle).toBe('dashed');
  });

  it('what the patient said is dashed, and says so', async () => {
    const { container } = await renderDir(
      <AlertChip kind="allergy" severity="warning" label="سلفا" source="self_reported" />,
      { dir },
    );
    const chip = chipOf(container);
    expect(getComputedStyle(chip).borderStyle).toBe('dashed');
    expect(chip.textContent).toContain(ar ? 'قالها المريض، لم تُؤكَّد' : 'not confirmed');
  });

  it('compact shows the label and still says everything', async () => {
    const screen = await renderDir(
      <AlertChip kind="allergy" severity="critical" label="بنسلين" compact onSelect={vi.fn()} />,
      { dir },
    );
    await expect
      .element(screen.getByRole('button'))
      .toHaveAccessibleName(ar ? 'حساسية: بنسلين · شديدة' : 'Allergy: بنسلين · severe');
  });

  it('with onSelect it is a button by mouse and keyboard, with the ring; never dismissable', async () => {
    const onSelect = vi.fn();
    const screen = await renderDir(
      <AlertChip kind="allergy" severity="critical" label="بنسلين" onSelect={onSelect} />,
      { dir },
    );
    await userEvent.tab();
    const button = screen.getByRole('button').element();
    expect(document.activeElement).toBe(button);
    await expectFocusRing(button);
    await userEvent.keyboard('{Enter}');
    await userEvent.click(button);
    expect(onSelect).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('button').elements()).toHaveLength(1);
  });

  it('the list puts critical first and opens the rest from «+N»', async () => {
    const onSelect = vi.fn();
    const screen = await renderDir(<AlertChipList alerts={ALERTS} onSelect={onSelect} />, { dir });
    const list = screen.getByRole('list', { name: ar ? 'تنبيهات المريض' : 'Patient alerts' });
    const shown = [...list.element().querySelectorAll('[data-alert]')].map(
      (chip) => chip.textContent,
    );
    expect(shown).toHaveLength(4);
    expect(shown[0]).toContain('سلفا');
    expect(shown[1]).toContain('بنسلين');
    expect(shown[2]).toContain('ارتفاع ضغط الدم');
    const more = screen.getByRole('button', {
      name: ar ? 'بقية التنبيهات، عددها 2' : 'The other alerts, 2',
    });
    expect(more.element().textContent).toContain('+2');
    await userEvent.click(more);
    const rest = screen.getByRole('dialog');
    await expect.poll(() => rest.element().textContent).toContain('يخاف من الإبر');
    await userEvent.click(rest.getByRole('button', { name: /يخاف من الإبر/ }));
    expect(onSelect).toHaveBeenLastCalledWith('note');
    await userEvent.keyboard('{Escape}');
    await expect.poll(() => screen.getByRole('dialog').elements().length).toBe(0);
  });

  it('never hides a critical alert behind «+N», and shows nothing for none', async () => {
    const { container, unmount } = await renderDir(<AlertChipList alerts={ALERTS} max={1} />, {
      dir,
    });
    expect(container.querySelectorAll('[data-alert="critical"]')).toHaveLength(2);
    expect(container.querySelectorAll('[data-alert]')).toHaveLength(2);
    await unmount();
    const empty = await renderDir(<AlertChipList alerts={[]} />, { dir });
    expect(empty.container.querySelector('ul')).toBeNull();
  });

  it('never hides what is known, or not asked, about allergies', async () => {
    const chronic = [1, 2, 3, 4, 5].map(
      (n): AlertChipListItem => ({
        id: `chronic-${String(n)}`,
        kind: 'chronic',
        severity: 'warning',
        label: `مرض ${String(n)}`,
      }),
    );
    const { container, unmount } = await renderDir(
      <AlertChipList
        alerts={[...chronic, { id: 'none', kind: 'allergy_not_recorded', severity: 'none' }]}
      />,
      { dir },
    );
    expect(container.querySelectorAll('[data-alert]')).toHaveLength(4);
    expect(container.textContent).toContain(ar ? 'لم تُسجَّل الحساسية' : 'Allergies not recorded');
    expect(container.textContent).toContain('+2');
    await unmount();
    const mild = await renderDir(
      <AlertChipList
        alerts={[...chronic, { id: 'mild', kind: 'allergy', severity: 'warning', label: 'سلفا' }]}
      />,
      { dir },
    );
    expect(chipOf(mild.container).textContent).toContain('سلفا');
  });

  it('a long name wraps, so its severity and its start stay in sight', async () => {
    const { container } = await renderDir(
      <div style={{ width: 200 }}>
        <AlertChip kind="allergy" severity="critical" label="Amoxicillin and clavulanic acid 875" />
      </div>,
      { dir },
    );
    const chip = chipOf(container);
    const text = chip.querySelector('span');
    expect(chip.getBoundingClientRect().width).toBeLessThanOrEqual(200);
    expect(chip.scrollWidth).toBeLessThanOrEqual(chip.clientWidth);
    expect(text?.scrollWidth).toBeLessThanOrEqual(text?.clientWidth ?? 0);
    expect(getComputedStyle(text as Element).textOverflow).toBe('clip');
  });

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    const { container } = await renderDir(
      <>
        <AlertChipList alerts={ALERTS} />
        <AlertChipList alerts={ALERTS} compact aria-label="مضغوطة" onSelect={vi.fn()} />
        <AlertChip kind="allergy_not_recorded" severity="none" />
        <AlertChip kind="no_known_allergy" severity="none" />
      </>,
      { dir, theme },
    );
    await expectAxeClean(container);
  });
});
