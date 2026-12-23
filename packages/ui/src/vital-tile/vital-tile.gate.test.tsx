// RTL gate (slice A-07-10 checkpoint 2): VitalTile and its Sparkline in Arabic RTL and English LTR.
// A mark is a word and an arrow beside the amber; the value and its unit read left to right; not
// measured is said, not only drawn; the line's numbers are its name, oldest first, and time runs
// left to right in both directions; axe is clean in both themes.
import { describe, expect, it } from 'vitest';
import { expectAxeClean, renderDir, tokenColor } from '../../test/support/index.ts';
import { Sparkline, VitalTile } from './vital-tile.tsx';

const DIRS = ['rtl', 'ltr'] as const;
const PULSE = ['76', '80', '78', '84', '88'];

describe.each(DIRS)('VitalTile gate in %s', (dir) => {
  const ar = dir === 'rtl';

  it.each([
    ['high', 'مرتفع ↑', 'High ↑'],
    ['low', 'منخفض ↓', 'Low ↓'],
    ['unclassified', 'بلا مجال معتمد', 'No agreed range'],
    ['normal', null, null],
  ] as const)('%s is said in a word', async (mark, arabic, english) => {
    const screen = await renderDir(
      <VitalTile label="ضغط الدم" value="130/85" unit="mmHg" mark={mark} />,
      { dir },
    );
    const tile = screen.getByRole('group', { name: 'ضغط الدم' }).element();
    const badge = tile.querySelector('[data-slot="badge"]');
    expect(badge?.textContent ?? null).toBe(ar ? arabic : english);
    const amber = mark === 'high' || mark === 'low';
    expect(getComputedStyle(tile).borderTopColor).toBe(
      tokenColor(`--shifa-color-${amber ? 'status-warning-border' : 'border-default'}`, tile),
    );
  });

  it('the value stands before its unit, left to right', async () => {
    const screen = await renderDir(
      <VitalTile label="الحرارة" value="37.9" unit="°C" mark="high" range="36.1–37.2" />,
      { dir },
    );
    const value = screen.getByText('37.9').element().getBoundingClientRect();
    const unit = screen.getByText('°C').element().getBoundingClientRect();
    expect(unit.left).toBeGreaterThanOrEqual(value.right - 1);
    expect(screen.container.textContent).toContain('36.1–37.2');
  });

  it('not measured is said, with no mark', async () => {
    const screen = await renderDir(
      <VitalTile label="الوزن" value={null} unit="kg" mark="not_measured" />,
      { dir },
    );
    const tile = screen.getByRole('group').element();
    expect(tile.textContent).toContain('—');
    expect(tile.textContent).toContain(ar ? 'لم تُقَس' : 'Not measured');
    expect(tile.textContent).not.toContain('kg');
    expect(tile.querySelector('[data-slot="badge"]')).toBeNull();
  });

  it('the line is named by its values and runs from the oldest on the left', async () => {
    const screen = await renderDir(<Sparkline values={['70', ...PULSE]} />, { dir });
    const line = screen.getByRole('img', {
      name: ar ? 'آخر 5 قيم: 76، 80، 78، 84، 88' : 'Last 5 values: 76, 80, 78, 84, 88',
    });
    const points = line.element().querySelector('polyline')?.getAttribute('points') ?? '';
    expect(points.split(' ')).toHaveLength(5);
    // The lowest at the foot on the left, the highest at the top on the right.
    expect(points.startsWith('2.0,16.0')).toBe(true);
    expect(points.endsWith('62.0,2.0')).toBe(true);
  });

  it('a slight change stays a gentle slope', async () => {
    const { container } = await renderDir(<Sparkline values={['36.8', '37.0']} />, { dir });
    const points = container.querySelector('polyline')?.getAttribute('points') ?? '';
    const [first = 0, last = 0] = points.split(' ').map((point) => Number(point.split(',')[1]));
    expect(first - last).toBeGreaterThan(0);
    expect(first - last).toBeLessThan(3);
  });

  it('draws equal values as a level line, and nothing with fewer than two', async () => {
    const level = await renderDir(<Sparkline values={['80', '80']} />, { dir });
    expect(level.container.querySelector('polyline')?.getAttribute('points')).toBe(
      '2.0,9.0 62.0,9.0',
    );
    await expect
      .element(level.getByRole('img'))
      .toHaveAccessibleName(ar ? 'آخر قيمتين: 80، 80' : 'Last 2 values: 80, 80');
    await level.unmount();
    const one = await renderDir(
      <VitalTile label="النبض" value="88" mark="normal" trend={['88']} meta="أول قياس" />,
      { dir },
    );
    expect(one.container.querySelector('svg[data-slot="sparkline"]')).toBeNull();
    expect(one.container.textContent).toContain('أول قياس');
  });

  it.each(['light', 'dark'] as const)('has no axe violations in %s', async (theme) => {
    const { container } = await renderDir(
      <>
        <VitalTile label="النبض" value="88" unit="/min" mark="high" trend={PULSE} range="60–80" />
        <VitalTile label="الطول" value="160" unit="cm" mark="unclassified" />
        <VitalTile label="الوزن" value={null} mark="not_measured" />
      </>,
      { dir, theme },
    );
    await expectAxeClean(container);
  });
});
