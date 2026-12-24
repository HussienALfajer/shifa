// RTL gate (slice A-08-06): PrescriptionLine and ToggleChip in Arabic RTL and English LTR. A Latin
// name stays left to right; the tools are named by the drug and say what they did; an allergy is a
// decision that is never made without a reason, whose first button is to remove; a decision made can
// be changed or kept; a read-only line offers nothing; axe is clean in both themes.
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { expectAxeClean, renderDir } from '../../test/support/index.ts';
import { DirectionProvider } from '../index.ts';
import { ToggleChip } from '../toggle-chip/toggle-chip.tsx';
import {
  PrescriptionLine,
  PrescriptionLineList,
  type PrescriptionLineProps,
} from './prescription-line.tsx';

const DIRS = ['rtl', 'ltr'] as const;
const LINE: PrescriptionLineProps = {
  index: 1,
  name: 'Paracetamol',
  strength: '500 mg',
  form: 'مضغوطات',
  instruction: 'حبة واحدة · 3 مرات يوميًا · بعد الطعام · لمدة 5 أيام',
  quantity: 15,
};
const ALERT = {
  kind: 'match',
  title: 'حساسية مسجّلة: بنسلين (شديدة)',
  text: 'أموكسيسيلين من مجموعة البنسلينات. سُجّل طفح.',
} as const;
const REASONS = ['لا بديل مناسب', 'الفائدة أكبر من الخطر'];

const line = (props: Partial<PrescriptionLineProps>) => (
  <PrescriptionLineList>
    <PrescriptionLine {...LINE} {...props} />
  </PrescriptionLineList>
);

describe.each(DIRS)('PrescriptionLine gate in %s', (dir) => {
  const ar = dir === 'rtl';

  it('shows the drug as printed, its Latin parts left to right', async () => {
    const screen = await renderDir(line({ note: 'مع كأس ماء' }), { dir });
    await expect.element(screen.getByRole('list')).toHaveAccessibleName(/\S/);
    expect(getComputedStyle(screen.getByText('Paracetamol').element()).direction).toBe('ltr');
    expect(getComputedStyle(screen.getByText('500 mg').element()).direction).toBe('ltr');
    await expect.element(screen.getByText(LINE.instruction)).toBeInTheDocument();
    expect(screen.container.textContent).toContain(ar ? 'العدد: 15' : 'Quantity: 15');
    expect(screen.container.textContent).toContain('مع كأس ماء');
  });

  it('says what is missing in place of the instruction', async () => {
    const screen = await renderDir(line({ missing: 'ينقص: المدة' }), { dir });
    await expect.element(screen.getByText('ينقص: المدة')).toBeInTheDocument();
    expect(screen.container.textContent).not.toContain(LINE.instruction);
  });

  it('its tools are named by the drug and act', async () => {
    const onEdit = vi.fn();
    const onRemove = vi.fn();
    const onMove = vi.fn();
    const screen = await renderDir(
      line({ onEdit, onRemove, onMove, move: { up: false, down: true } }),
      { dir },
    );
    const button = (name: string) => screen.getByRole('button', { name });
    await expect.element(button(ar ? 'ارفع Paracetamol' : 'Move Paracetamol up')).toBeDisabled();
    await userEvent.click(button(ar ? 'أنزل Paracetamol' : 'Move Paracetamol down'));
    expect(onMove).toHaveBeenLastCalledWith(1);
    const edit = button(ar ? 'عدّل Paracetamol' : 'Edit Paracetamol');
    await expect.element(edit).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(edit);
    expect(onEdit).toHaveBeenCalledTimes(1);
    await userEvent.click(button(ar ? 'احذف Paracetamol' : 'Remove Paracetamol'));
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it('an allergy asks for a decision, and going on needs a reason', async () => {
    const onAcknowledge = vi.fn();
    const onRemove = vi.fn();
    const screen = await renderDir(
      line({ alert: ALERT, reasons: REASONS, onAcknowledge, onRemove, onEdit: vi.fn() }),
      { dir },
    );
    const box = screen.getByRole('alert');
    expect(box.element().textContent).toContain(ALERT.title);
    // The first button of the box removes the drug.
    const goOn = box.getByRole('button', { name: ar ? /أقرّ وأكمل/ : /Acknowledge/ });
    const remove = box.getByRole('button', { name: ar ? /احذف الدواء/ : /Remove the drug/ });
    expect(
      remove.element().compareDocumentPosition(goOn.element()) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    await expect.element(goOn).toBeDisabled();
    await userEvent.type(box.getByRole('textbox'), '   ');
    await expect.element(goOn).toBeDisabled();
    const chip = box.getByRole('button', { name: REASONS[0] ?? '', exact: true });
    await userEvent.click(chip);
    await expect.element(chip).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(goOn);
    expect(onAcknowledge).toHaveBeenLastCalledWith(REASONS[0]);
    await userEvent.click(remove);
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it('a reason typed for one warning does not answer the next', async () => {
    const asked = (index: number, alert: PrescriptionLineProps['alert']) => (
      <DirectionProvider dir={dir}>
        {line({ index, alert, reasons: REASONS, onAcknowledge: vi.fn() })}
      </DirectionProvider>
    );
    const screen = await render(asked(1, ALERT));
    await userEvent.fill(screen.getByRole('textbox'), 'طفح قديم');
    // The same warning drawn again keeps what is being typed.
    await screen.rerender(asked(2, ALERT));
    await expect.element(screen.getByRole('textbox')).toHaveValue('طفح قديم');
    await screen.rerender(asked(2, { ...ALERT, text: 'سُجّلت صدمة تحسسية.' }));
    await expect.element(screen.getByRole('textbox')).toHaveValue('');
  });

  it('a decision made says its reason, and can be changed or kept', async () => {
    const onAcknowledge = vi.fn();
    const screen = await renderDir(
      line({
        alert: ALERT,
        acknowledged: { reason: 'لا بديل مناسب', by: '10:49' },
        reasons: REASONS,
        onAcknowledge,
      }),
      { dir },
    );
    expect(screen.getByRole('alert').elements()).toHaveLength(0);
    expect(screen.container.textContent).toContain('لا بديل مناسب');
    const change = screen.getByRole('button', { name: ar ? 'غيّر القرار' : 'Change the decision' });
    await userEvent.click(change);
    await expect.element(screen.getByRole('textbox')).toHaveValue('لا بديل مناسب');
    await userEvent.click(
      screen.getByRole('button', { name: ar ? 'أبقِ القرار' : 'Keep the decision' }),
    );
    expect(screen.getByRole('textbox').elements()).toHaveLength(0);
    await userEvent.click(change);
    await userEvent.fill(screen.getByRole('textbox'), 'سبب آخر');
    await userEvent.click(screen.getByRole('button', { name: ar ? /أقرّ/ : /Acknowledge/ }));
    expect(onAcknowledge).toHaveBeenLastCalledWith('سبب آخر');
  });

  it('read only: the alert is seen, nothing can be pressed', async () => {
    const screen = await renderDir(
      line({
        readOnly: true,
        alert: ALERT,
        onEdit: vi.fn(),
        onRemove: vi.fn(),
        onAcknowledge: vi.fn(),
      }),
      { dir },
    );
    expect(screen.container.textContent).toContain(ALERT.title);
    expect(screen.getByRole('button').elements()).toHaveLength(0);
  });

  it('its editor shows only while it is open', async () => {
    const shut = await renderDir(line({ children: <p>editor</p> }), { dir });
    expect(shut.getByText('editor').elements()).toHaveLength(0);
    await shut.unmount();
    const open = await renderDir(line({ editing: true, children: <p>editor</p> }), { dir });
    await expect.element(open.getByText('editor')).toBeInTheDocument();
  });

  it('a chip is a toggle only when told, reached and pressed by keyboard', async () => {
    const onClick = vi.fn();
    const screen = await renderDir(
      <>
        <ToggleChip pressed onClick={onClick}>
          بعد الطعام
        </ToggleChip>
        <ToggleChip tone="mine" icon="plus" onClick={onClick}>
          Paracetamol
        </ToggleChip>
      </>,
      { dir },
    );
    const [first, second] = screen.getByRole('button').elements();
    expect(first?.getAttribute('aria-pressed')).toBe('true');
    expect(second?.hasAttribute('aria-pressed')).toBe(false);
    await userEvent.keyboard('{Tab}{Enter}{Tab} ');
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it.each(['light', 'dark'] as const)('axe is clean, %s', async (theme) => {
    const screen = await renderDir(
      <PrescriptionLineList>
        <PrescriptionLine
          {...LINE}
          onEdit={vi.fn()}
          onRemove={vi.fn()}
          alert={ALERT}
          reasons={REASONS}
          onAcknowledge={vi.fn()}
        />
        <PrescriptionLine
          {...LINE}
          index={2}
          alert={{ ...ALERT, kind: 'related' }}
          acknowledged={{ reason: 'لا بديل مناسب' }}
          onAcknowledge={vi.fn()}
          badges={[{ label: 'نص حر', tone: 'outline' }]}
        />
        <PrescriptionLine {...LINE} index={3} missing="ينقص: المدة" editing />
      </PrescriptionLineList>,
      { dir, theme },
    );
    await expectAxeClean(screen.container);
  });
});
