// RTL gate (slice A-11a-03): PaperRow in Arabic RTL and English LTR. Each state has its words and only
// the action it allows, named with its paper; the change is said once; axe is clean in both themes.
import { describe, expect, it, vi } from 'vitest';
import { expectAxeClean, renderDir } from '../../test/support/index.ts';
import { PaperRow, type PaperState } from './paper-row.tsx';

const TITLE = 'ترخيص المزاولة';
/** The state, its words and its action, in Arabic and in English. */
const STATES: [PaperState, [string, string], [string, string] | null][] = [
  ['missing', ['لم تُضف بعد', 'Not added yet'], ['أضف', 'Add']],
  ['uploading', ['جارٍ الرفع', 'Uploading'], null],
  ['ready', ['جاهزة', 'Ready'], ['بدّل', 'Change']],
  ['rejected', ['لم تُرفع', 'Not uploaded'], ['اختر غيرها', 'Choose another']],
  ['returned', ['أُعيدت', 'Returned'], ['أضف صورة جديدة', 'Add a new picture']],
  ['in_review', ['قيد المراجعة', 'In review'], null],
  ['accepted', ['مقبولة', 'Accepted'], null],
];

describe.each(['rtl', 'ltr'] as const)('PaperRow gate in %s', (dir) => {
  const at = dir === 'rtl' ? 0 : 1;

  it.each(STATES)('%s: its words and its action', async (state, words, action) => {
    const onPick = vi.fn();
    const screen = await renderDir(<PaperRow title={TITLE} state={state} onPick={onPick} />, {
      dir,
    });
    await expect.element(screen.getByRole('group', { name: TITLE })).toBeVisible();
    expect(screen.container.textContent).toContain(words[at]);
    if (!action) {
      expect(screen.container.querySelector('button')).toBeNull();
      return;
    }
    await screen.getByRole('button', { name: `${action[at] ?? ''}: ${TITLE}` }).click();
    expect(onPick).toHaveBeenCalledTimes(1);
  });

  it('is only read without a chooser, and shows what the platform wrote', async () => {
    const screen = await renderDir(
      <PaperRow title={TITLE} state="returned" detail="أُعيدت اليوم" note="«الرقم غير مقروء»" />,
      { dir },
    );
    expect(screen.container.querySelector('button')).toBeNull();
    await expect.element(screen.getByText('«الرقم غير مقروء»')).toBeVisible();
  });

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    const { container } = await renderDir(
      <div className="grid gap-2">
        {STATES.map(([state]) => (
          <PaperRow
            key={state}
            title={`${TITLE} ${state}`}
            state={state}
            detail="صورة · 1.8 م.ب"
            note={state === 'returned' ? 'الرقم غير مقروء' : undefined}
            onPick={() => undefined}
          />
        ))}
      </div>,
      { dir, theme },
    );
    await expectAxeClean(container);
  });
});
