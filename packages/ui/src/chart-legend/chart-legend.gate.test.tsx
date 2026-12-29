// RTL gate (slice B-01-04): the marks and signs of the dental chart. Each has a shape of its own, so
// none is told by its colour alone; the planned ones are striped or dashed; the legend says each in a
// word; axe is clean in both themes.
import { describe, expect, it } from 'vitest';
import { say } from '../../test/dental-chart.tsx';
import { expectAxeClean, renderDir } from '../../test/support/index.ts';
import { ChartLegend } from './chart-legend.tsx';
import { ChartMark, type ChartMarkTone, ToothSign } from './chart-mark.tsx';

const TONES: readonly ChartMarkTone[] = [
  'caries',
  'fill',
  'crown',
  'canal',
  'implant',
  'extracted',
  'missing',
  'planned',
  'out',
  'implantPlan',
];
/** The drawing with its colours and ids taken away. */
const shape = (svg: Element) =>
  svg.innerHTML
    .replaceAll(/ class="[^"]*"/g, '')
    .replaceAll(/ id="[^"]*"/g, '')
    .replaceAll(/url\([^)]*\)/g, 'stripes');

describe('the marks', () => {
  it('differ from each other without their colours', async () => {
    const screen = await renderDir(TONES.map((tone) => <ChartMark key={tone} tone={tone} />));
    const shapes = [...screen.container.querySelectorAll('[data-slot="chart-mark"]')].map(shape);
    expect(shapes).toHaveLength(TONES.length);
    expect(new Set(shapes).size).toBe(TONES.length);
  });

  it('what is planned is striped or dashed', async () => {
    const screen = await renderDir(
      <>
        <ChartMark tone="planned" />
        <ChartMark tone="out" />
        <ChartMark tone="implantPlan" />
        <ToothSign sign="veneer" planned />
        <ToothSign sign="veneer" />
      </>,
    );
    const broken = [...screen.container.querySelectorAll('svg')].map(
      (svg) => svg.querySelector('pattern, [stroke-dasharray]') !== null,
    );
    expect(broken).toEqual([true, true, true, true, false]);
  });
});

describe.each(['rtl', 'ltr'] as const)('ChartLegend gate in %s', (dir) => {
  it.each(['light', 'dark'] as const)('says every mark in a word: %s', async (theme) => {
    const screen = await renderDir(
      <ChartLegend
        items={[
          { mark: 'caries', label: say('mark_caries') },
          { mark: 'planned', label: say('mark_planned') },
          { sign: 'watch', label: say('item_watch') },
        ]}
      />,
      { dir, theme },
    );
    const list = screen.getByRole('list', {
      name: dir === 'rtl' ? 'معنى العلامات' : 'What the marks mean',
    });
    expect([...list.element().children].map((li) => li.textContent)).toEqual([
      'نخر',
      'علاج مخطط له',
      'للمراقبة',
    ]);
    await expectAxeClean(screen.container);
  });
});

it('shows nothing when nothing is on the mouth', async () => {
  const screen = await renderDir(<ChartLegend items={[]} />);
  expect(screen.container.querySelector('[data-slot="chart-legend"]')).toBeNull();
});
