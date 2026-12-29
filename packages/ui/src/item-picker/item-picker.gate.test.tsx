// RTL gate (slice B-01-04): the item picker in Arabic RTL and English LTR. The arrows move between
// the groups in the reading direction; Shift and a digit takes a favourite, whatever the keyboard
// writes for it, but not in a field, under a dialog or while the favourites are changed; axe is clean.
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { FAVOURITES, favouritesOf, groupsOf } from '../../test/dental-chart.tsx';
import { expectAxeClean, renderDir } from '../../test/support/index.ts';
import { ItemPicker } from './item-picker.tsx';

const SHIFT_2 = '{Shift>}[Digit2]{/Shift}';
const base = { favourites: favouritesOf(FAVOURITES), groups: groupsOf() };

function Changing() {
  const [mine, setMine] = useState<string[]>(['caries', 'crown']);
  return (
    <ItemPicker
      favourites={favouritesOf(FAVOURITES.filter((i) => mine.includes(i)))}
      groups={groupsOf()}
      onTake={take}
      onFavouriteToggle={(id) => {
        setMine(mine.includes(id) ? mine.filter((i) => i !== id) : [...mine, id]);
      }}
    />
  );
}
const take = vi.fn<(id: string) => void>();

describe.each(['rtl', 'ltr'] as const)('ItemPicker gate in %s', (dir) => {
  const ar = dir === 'rtl';

  it.each(['light', 'dark'] as const)('shows the favourites, one in hand: %s', async (theme) => {
    const screen = await renderDir(<ItemPicker {...base} taken="filling" onTake={take} />, {
      dir,
      theme,
    });
    const filling = screen.getByRole('button', { name: 'حشوة' });
    await expect.element(filling).toHaveAttribute('aria-pressed', 'true');
    await expect.element(filling).toHaveAttribute('aria-keyshortcuts', 'Shift+2');
    await expect
      .element(screen.getByRole('button', { name: 'نخر' }))
      .toHaveAttribute('aria-pressed', 'false');
    await expectAxeClean(screen.container);
  });

  it('the arrows go from group to group, and a press takes an item', async () => {
    take.mockClear();
    const screen = await renderDir(<ItemPicker {...base} onTake={take} />, { dir });
    screen.getByRole('tab', { name: 'مفضلتي' }).element().focus();
    await userEvent.keyboard(ar ? '{ArrowLeft}' : '{ArrowRight}');
    await expect
      .element(screen.getByRole('tab', { name: 'المشاهدات' }))
      .toHaveAttribute('aria-selected', 'true');
    await screen.getByRole('button', { name: 'للمراقبة' }).click();
    expect(take.mock.calls).toEqual([['watch']]);
  });

  it('Shift and a digit takes a favourite, from any tab', async () => {
    take.mockClear();
    const screen = await renderDir(<ItemPicker {...base} onTake={take} />, { dir });
    await userEvent.keyboard(SHIFT_2);
    expect(take.mock.calls).toEqual([['filling']]);
    await screen.getByRole('tab', { name: 'أطفال ووقاية' }).click();
    await userEvent.keyboard(SHIFT_2);
    expect(take).toHaveBeenCalledTimes(2);
    // A plain digit is a tooth's number, and there is no ninth favourite.
    await userEvent.keyboard('2');
    await userEvent.keyboard('{Shift>}[Digit9]{/Shift}');
    expect(take).toHaveBeenCalledTimes(2);
  });

  it('leaves the keys to a field, to a dialog and to the page that asks for them', async () => {
    take.mockClear();
    const screen = await renderDir(
      <>
        <input aria-label="note" />
        <ItemPicker {...base} onTake={take} />
      </>,
      { dir },
    );
    await screen.getByRole('textbox').click();
    await userEvent.keyboard(SHIFT_2);
    await screen.unmount();
    const open = await renderDir(
      <>
        <div role="dialog" aria-modal="true" aria-label="open" />
        <ItemPicker {...base} onTake={take} />
      </>,
      { dir },
    );
    await userEvent.keyboard(SHIFT_2);
    await open.unmount();
    await renderDir(<ItemPicker {...base} keysOff onTake={take} />, { dir });
    await userEvent.keyboard(SHIFT_2);
    expect(take).not.toHaveBeenCalled();
  });

  it('changes the favourites in place', async () => {
    take.mockClear();
    const screen = await renderDir(<Changing />, { dir });
    await screen.getByRole('button', { name: ar ? 'غيّر المفضلة' : 'Change favourites' }).click();
    const implant = screen.getByRole('button', { name: 'زرعة' });
    await expect.element(implant).toHaveAttribute('aria-pressed', 'false');
    await implant.click();
    await expect.element(implant).toHaveAttribute('aria-pressed', 'true');
    await screen.getByRole('button', { name: 'نخر' }).click();
    await userEvent.keyboard('{Shift>}[Digit1]{/Shift}');
    await expectAxeClean(screen.container);
    await screen.getByRole('button', { name: ar ? 'تم الاختيار' : 'Done' }).click();
    expect(take).not.toHaveBeenCalled();
    const left = screen.getByRole('tabpanel').element().querySelectorAll('button[aria-pressed]');
    expect([...left].map((b) => b.querySelectorAll('span')[1]?.textContent)).toEqual([
      'تاج',
      'زرعة',
    ]);
  });
});
