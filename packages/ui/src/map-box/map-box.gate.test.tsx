// RTL gate (slice A-11a-03): MapBox in Arabic RTL and English LTR. It waits to be asked, then holds
// the app's map with OpenStreetMap's credit; axe is clean in both themes.
import { describe, expect, it } from 'vitest';
import { expectAxeClean, renderDir } from '../../test/support/index.ts';
import { MapBox } from './map-box.tsx';

const LABEL = 'خريطة فرع الشهباء';

describe.each(['rtl', 'ltr'] as const)('MapBox gate in %s', (dir) => {
  it('waits to be asked, then gives credit', async () => {
    const asked = await renderDir(
      <MapBox
        label={LABEL}
        ask={<button type="button">أظهر الخريطة</button>}
        note="تُحمَّل عند الطلب فقط."
      />,
      { dir },
    );
    await expect.element(asked.getByRole('group', { name: LABEL })).toBeVisible();
    await expect.element(asked.getByRole('button', { name: 'أظهر الخريطة' })).toBeVisible();
    expect(asked.container.textContent).not.toContain('OpenStreetMap');
    await asked.unmount();
    const shown = await renderDir(
      <MapBox label={LABEL} tall>
        <div data-map="" />
      </MapBox>,
      { dir },
    );
    expect(shown.container.textContent).toBe('© OpenStreetMap');
    expect(shown.container.querySelector('[data-map]')).not.toBeNull();
  });

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    const { container } = await renderDir(
      <MapBox label={LABEL} note="تُحمَّل عند الطلب فقط.">
        <div />
      </MapBox>,
      { dir, theme },
    );
    await expectAxeClean(container);
  });
});
