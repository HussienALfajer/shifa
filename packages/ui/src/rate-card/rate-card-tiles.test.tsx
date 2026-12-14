// RateCard per tile (A-06-10, OD-210; backlog A-06-09 N4; sheet A06SheetRateCard, approved by the
// owner 2026-12-14): each currency's tile carries its own state (fresh, stale, none) as a word on
// the tile, the card's state is the worst of its tiles unless the screen names one (offline), and a
// branch rate shows the clinic's rate beside «سعر الفرع» (gap 7). Both directions, light and dark.
import { describe, expect, it, vi } from 'vitest';
import { DOCTORS } from '../../test/fixtures.ts';
import { expectAxeClean, renderDir } from '../../test/support/index.ts';
import { RateCard, type RateCardProps, type RateCardRate } from './rate-card.tsx';

function one(selector: string, scope: ParentNode = document): HTMLElement {
  const el = scope.querySelector<HTMLElement>(selector);
  if (el === null) throw new Error(`no ${selector}`);
  return el;
}

const stateOf = (el: HTMLElement) => el.getAttribute('data-state');

const DIRS = ['rtl', 'ltr'] as const;
const BY = DOCTORS[2]?.name.replace(/^د\.\s*/, '') ?? '';
const SYP: RateCardRate = {
  currency: 'SYP',
  name: 'ليرة سورية جديدة',
  symbol: 'ل.س',
  receive: '145.25',
  give: '144.50',
  since: `من 09:05 اليوم · ${BY}`,
};
const TRY: RateCardRate = {
  currency: 'TRY',
  name: 'ليرة تركية',
  symbol: 'ل.ت',
  receive: '41.80',
  give: '41.80',
  since: `من 08:10 اليوم · ${BY}`,
};
const BASE: RateCardProps = {
  branch: 'فرع الشهباء',
  base: 'دولار أمريكي',
  baseUnit: 'دولار',
  asOf: 'الآن 17:20',
  rates: [SYP, TRY],
  stripMeta: `من 09:05 · ${BY}`,
};
const MIXED: RateCardProps = { ...BASE, rates: [SYP, { ...TRY, state: 'stale' }] };
const MIXED_NONE: RateCardProps = {
  ...BASE,
  rates: [SYP, { ...TRY, state: 'none', since: 'آخر سعر: أمس 17:40' }],
};
const AZAZ: RateCardProps = {
  ...BASE,
  branch: 'فرع اعزاز',
  rates: [{ ...TRY, receive: '41.50', give: '41.30', branchRate: true, clinicRate: '41.80' }],
};

const words = {
  rtl: { stale: 'السعر قديم', none: 'لا سعر اليوم', fresh: 'محدّثة', clinic: 'سعر العيادة' },
  ltr: { stale: 'Rate is old', none: 'No rate today', fresh: 'Up to date', clinic: 'Clinic rate' },
};

describe.each(DIRS)('RateCard tiles in a %s page (OD-210)', (dir) => {
  const w = words[dir];

  it('a mixed day: the stale tile says so, the fresh one does not, the card is stale', async () => {
    const screen = await renderDir(<RateCard {...MIXED} />, { dir });
    const card = one('[data-slot="rate-card"]');
    expect(stateOf(card)).toBe('stale');
    expect(stateOf(one('[data-currency="TRY"]'))).toBe('stale');
    expect(one('[data-currency="TRY"]').textContent).toContain(w.stale);
    expect(stateOf(one('[data-currency="SYP"]'))).toBe('fresh');
    expect(one('[data-currency="SYP"]').textContent).not.toContain(w.stale);
    expect(one('header', card).textContent).toContain(w.stale);
    await screen.unmount();
  });

  it('a tile with no rate today is struck through and makes the card «none»', async () => {
    const screen = await renderDir(<RateCard {...MIXED_NONE} onManage={vi.fn()} />, { dir });
    expect(stateOf(one('[data-slot="rate-card"]'))).toBe('none');
    const tile = one('[data-currency="TRY"]');
    expect(tile.textContent).toContain(w.none);
    expect(tile.querySelector('s')?.textContent).toBe('41.80');
    // The fresh currency stays usable beside it.
    expect(one('[data-currency="SYP"]').querySelector('s')).toBeNull();
    await screen.unmount();
  });

  it('a state the screen names wins over the tiles (offline)', async () => {
    const screen = await renderDir(<RateCard {...MIXED} state="offline" />, { dir });
    expect(stateOf(one('[data-slot="rate-card"]'))).toBe('offline');
    await screen.unmount();
  });

  it('every tile fresh, or no tile state at all, leaves the card fresh', async () => {
    const screen = await renderDir(
      <RateCard {...BASE} rates={[{ ...SYP, state: 'fresh' }, TRY]} />,
      { dir },
    );
    expect(stateOf(one('[data-slot="rate-card"]'))).toBe('fresh');
    expect(one('[data-slot="rate-card"]').textContent).toContain(w.fresh);
    await screen.unmount();
  });

  it('a branch rate shows the clinic rate beside «سعر الفرع»', async () => {
    const screen = await renderDir(<RateCard {...AZAZ} />, { dir });
    const tile = one('[data-currency="TRY"]');
    expect(tile.textContent).toContain(dir === 'rtl' ? 'سعر الفرع' : 'Branch rate');
    expect(tile.textContent).toContain(w.clinic);
    const clinic = one('[data-slot="rate-clinic"]', tile);
    expect(clinic.textContent).toContain('41.80');
    expect(clinic.querySelector('[dir="ltr"]')?.textContent).toBe('41.80');
    await screen.unmount();
  });

  it('the strip takes the worst tile and strikes the unusable rate', async () => {
    const screen = await renderDir(
      <RateCard {...MIXED_NONE} variant="strip" onDetails={vi.fn()} />,
      { dir },
    );
    const strip = one('[data-slot="rate-strip"]');
    expect(stateOf(strip)).toBe('none');
    expect(strip.textContent).toContain(w.none);
    expect(strip.querySelector('s')?.textContent).toBe('41.80');
    await screen.unmount();
  });

  it.each(['light', 'dark'] as const)('is axe-clean in %s', async (theme) => {
    for (const props of [MIXED, MIXED_NONE, AZAZ, { ...MIXED, variant: 'strip' as const }]) {
      const screen = await renderDir(<RateCard {...props} onManage={vi.fn()} />, { dir, theme });
      await expectAxeClean(screen.container);
      await screen.unmount();
    }
  });
});
