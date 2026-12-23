// RTL gate (slice A-07-10 checkpoint 3): NoteSection in Arabic RTL and English LTR. The heading
// names the text; a chip reports its phrase with the selection of the text; the chips are one Tab
// stop with arrows, a disabled one reachable and dead; the copied strip says where the text came
// from and undoes it; a signed section is text only; axe is clean.
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { expectAxeClean, renderDir } from '../../test/support/index.ts';
import { type NotePhrase, NoteSection, type NoteSectionProps } from './note-section.tsx';

const DIRS = ['rtl', 'ltr'] as const;
const PHRASES: NotePhrase[] = [
  { id: 'shared', label: 'ألم حلق منذ أيام' },
  { id: 'mine', label: 'سعال ليلي', mine: true },
  { id: 'off', label: 'حرارة', disabled: true },
];

function Section(props: Partial<NoteSectionProps>) {
  const [value, setValue] = useState(props.value ?? '');
  return <NoteSection title="الشكوى الرئيسية" {...props} value={value} onValueChange={setValue} />;
}

describe.each(DIRS)('NoteSection gate in %s', (dir) => {
  const ar = dir === 'rtl';

  it('the heading names the section and its text, and says it is needed to sign', async () => {
    const screen = await renderDir(<Section required />, { dir });
    const name = ar ? 'الشكوى الرئيسية (لازم للتوقيع)' : 'الشكوى الرئيسية (needed to sign)';
    await expect.element(screen.getByRole('heading', { level: 3, name })).toBeInTheDocument();
    const text = screen.getByRole('textbox', { name });
    await userEvent.type(text, 'ألم');
    await expect.element(text).toHaveValue('ألم');
  });

  it('a chip reports its phrase and where the caret was', async () => {
    const onPhrase = vi.fn();
    const screen = await renderDir(
      <Section value="ألم في الحلق" phrases={PHRASES} onPhrase={onPhrase} />,
      { dir },
    );
    const text = screen.getByRole('textbox').element() as HTMLTextAreaElement;
    text.focus();
    text.setSelectionRange(3, 6);
    await userEvent.click(screen.getByRole('button', { name: 'سعال ليلي' }));
    expect(onPhrase).toHaveBeenLastCalledWith('mine', { start: 3, end: 6 });
  });

  it('a phrase goes after the text when nobody was in it yet', async () => {
    const onPhrase = vi.fn();
    const value = 'ألم في الحلق';
    const screen = await renderDir(
      <Section value={value} phrases={PHRASES} onPhrase={onPhrase} />,
      { dir },
    );
    await userEvent.click(screen.getByRole('button', { name: 'سعال ليلي' }));
    expect(onPhrase).toHaveBeenLastCalledWith('mine', { start: value.length, end: value.length });
  });

  it('the copy waits in its place while the text is written on', async () => {
    const onCopyPrevious = vi.fn();
    const screen = await renderDir(
      <Section value="ألم" onCopyPrevious={onCopyPrevious} copyDisabled />,
      { dir },
    );
    const name = ar ? 'نفس الزيارة السابقة' : 'Same as last visit';
    await userEvent.click(screen.getByRole('button', { name }), { force: true });
    expect(onCopyPrevious).not.toHaveBeenCalled();
    await expect.element(screen.getByRole('textbox')).toBeEnabled();
  });

  it('disabled: the text stays and nothing changes it', async () => {
    const onPhrase = vi.fn();
    const onCopyPrevious = vi.fn();
    const onUndo = vi.fn();
    const screen = await renderDir(
      <Section
        value="ألم"
        disabled
        phrases={PHRASES}
        onPhrase={onPhrase}
        onCopyPrevious={onCopyPrevious}
        copied={{ text: 'منسوخ من زيارة سابقة', onUndo }}
      />,
      { dir },
    );
    await expect.element(screen.getByRole('textbox')).toBeDisabled();
    const buttons = screen.getByRole('button').elements();
    expect(buttons).toHaveLength(5);
    for (const button of buttons) await userEvent.click(button, { force: true });
    expect(onPhrase).not.toHaveBeenCalled();
    expect(onCopyPrevious).not.toHaveBeenCalled();
    expect(onUndo).not.toHaveBeenCalled();
    await expect.element(screen.getByRole('textbox')).toHaveValue('ألم');
  });

  it('the doctor’s own phrases come first, named by a word', async () => {
    const screen = await renderDir(<Section phrases={PHRASES} onPhrase={vi.fn()} />, { dir });
    const mine = screen.getByRole('group', { name: ar ? 'عباراتي:' : 'My phrases:' });
    expect(mine.getByRole('button').elements()).toHaveLength(1);
    const buttons = screen.getByRole('button').elements();
    expect(buttons[0]?.textContent).toBe('سعال ليلي');
  });

  it('the chips are one Tab stop; the arrows follow the direction; a disabled one is dead', async () => {
    const onPhrase = vi.fn();
    const screen = await renderDir(<Section phrases={PHRASES} onPhrase={onPhrase} />, { dir });
    screen.getByRole('textbox').element().focus();
    await userEvent.tab();
    const button = (name: string) => screen.getByRole('button', { name }).element();
    expect(document.activeElement).toBe(button('سعال ليلي'));
    await userEvent.keyboard(ar ? '{ArrowLeft}' : '{ArrowRight}');
    await expect.poll(() => document.activeElement).toBe(button('ألم حلق منذ أيام'));
    await userEvent.keyboard(ar ? '{ArrowLeft}' : '{ArrowRight}');
    await expect.poll(() => document.activeElement).toBe(button('حرارة'));
    await userEvent.keyboard('{Enter}');
    await userEvent.click(button('حرارة'), { force: true });
    expect(onPhrase).not.toHaveBeenCalled();
  });

  it('says where a copied text came from, and undoes it', async () => {
    const onCopyPrevious = vi.fn();
    const onUndo = vi.fn();
    const source = 'منسوخ من زيارة 18/11/2026 · راجعه قبل التوقيع.';
    const screen = await renderDir(
      <Section value="ألم" onCopyPrevious={onCopyPrevious} copied={{ text: source, onUndo }} />,
      { dir },
    );
    await expect.element(screen.getByRole('textbox')).toHaveAccessibleDescription(source);
    await expect.element(screen.getByRole('status')).toHaveTextContent(source);
    await userEvent.click(
      screen.getByRole('button', { name: ar ? 'تراجع عن النسخ' : 'Undo the copy' }),
    );
    expect(onUndo).toHaveBeenCalledTimes(1);
    await userEvent.click(
      screen.getByRole('button', { name: ar ? 'نفس الزيارة السابقة' : 'Same as last visit' }),
    );
    expect(onCopyPrevious).toHaveBeenCalledTimes(1);
  });

  it('a signed section is its text alone, with its lines', async () => {
    const screen = await renderDir(
      <NoteSection
        title="الفحص"
        value={'سطر أول\nسطر ثان'}
        readOnly
        required
        phrases={PHRASES}
        onPhrase={vi.fn()}
        onCopyPrevious={vi.fn()}
      />,
      { dir },
    );
    expect(screen.getByRole('textbox').elements()).toHaveLength(0);
    expect(screen.getByRole('button').elements()).toHaveLength(0);
    const text = screen.container.querySelector('p');
    expect(getComputedStyle(text as Element).whiteSpace).toContain('pre-wrap');
    await screen.unmount();
    const empty = await renderDir(
      <NoteSection title="الفحص" value="" readOnly emptyText="لم يُكتب" />,
      { dir },
    );
    expect(empty.container.textContent).toContain('لم يُكتب');
  });

  it('an error is read with the text', async () => {
    const screen = await renderDir(<Section required error="اكتب الشكوى قبل التوقيع" />, { dir });
    const text = screen.getByRole('textbox');
    await expect.element(text).toHaveAttribute('aria-invalid', 'true');
    await expect.element(text).toHaveAccessibleDescription(/اكتب الشكوى قبل التوقيع/);
  });

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    const { container } = await renderDir(
      <>
        <Section
          required
          phrases={PHRASES}
          onPhrase={vi.fn()}
          onCopyPrevious={vi.fn()}
          copied={{ text: 'منسوخ من زيارة سابقة', onUndo: vi.fn() }}
          hint="تلميح"
        />
        <NoteSection title="الفحص" value="" readOnly />
      </>,
      { dir, theme },
    );
    await expectAxeClean(container);
  });
});
