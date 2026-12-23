// Slice A-07-13: what «اتجاه العلامات» draws and what a history editor sends, pure. Every body an
// editor can send parses with the contract; a change holds only what the person changed.
import { AddHistoryItemRequest, ChangeHistoryItemRequest } from '@shifa/contracts';
import { describe, expect, it } from 'vitest';
import { BOX, choicesOf, linesOf, plotOf, readingsOf } from '../src/clinical/chart/trend.ts';
import {
  additionOf,
  changeOf,
  emptyForm,
  flagMatters,
  formOfItem,
  type HistoryForm,
  problemsOf,
  withItem,
} from '../src/clinical/history/model.ts';
import {
  APPENDIX,
  CHRONIC,
  history,
  OLD_PILL,
  PENICILLIN,
  PREGNANCY,
  TRENDS,
  trend,
  WARFARIN,
} from './a07-chart-support.ts';

const TODAY = '2026-12-23';

describe('the trend', () => {
  it('offers only what was taken, the pressure as one choice of two lines', () => {
    expect(choicesOf(TRENDS)).toEqual(['pressure', 'weight']);
    expect(linesOf(TRENDS, 'pressure').map((l) => l.vital)).toEqual(['systolic', 'diastolic']);
    expect(choicesOf([trend('pulse', [])])).toEqual([]);
  });

  it('reads each moment as one value, a missing half as a dash', () => {
    const systolic = trend('systolic', ['126', '142'], { high: '129' });
    const lines = [systolic, trend('diastolic', ['80'], { high: '84' })];
    expect(readingsOf(lines).map((r) => [r.value, r.off])).toEqual([
      ['126/80', false],
      ['142/—', true],
    ]);
  });

  it('draws nothing for one reading, and keeps every point and limit in the box', () => {
    expect(plotOf(linesOf(TRENDS, 'weight'))).toBeNull();
    const plot = plotOf(linesOf(TRENDS, 'pressure'));
    // Of the pressure, the highest normal of each line.
    expect(plot?.limits.map((l) => l.key)).toEqual(['systolic-high', 'diastolic-high']);
    const dots = plot?.lines.flatMap((l) => l.dots) ?? [];
    expect(dots).toHaveLength(6);
    for (const { x, y } of dots) {
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(BOX.width);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(BOX.height);
    }
    expect(dots.filter((d) => d.off).map((d) => d.title)).toEqual([
      '142 · 05/10',
      '131 · 05/11',
      '91 · 05/10',
    ]);
    // Time goes with the reading of numbers, the oldest first.
    expect(plot?.labels.map((l) => l.words)).toEqual(['05/09', '05/10', '05/11']);
  });

  it('a value that never moved is a level line', () => {
    const plot = plotOf([trend('height', ['170', '170'])]);
    const [first, second] = plot?.lines[0]?.dots ?? [];
    expect(first?.y).toBe(second?.y);
  });
});

const form = (type: HistoryForm['type'], extra: Partial<HistoryForm> = {}): HistoryForm => ({
  ...emptyForm(type),
  ...extra,
});

describe('what an editor sends', () => {
  const listed = formOfItem(CHRONIC).listed;
  it.each([
    form('allergy', { main: ' بنسلين ', reaction: 'طفح', severity: 'severe', flagged: true }),
    form('allergy', { main: 'بنسلين' }),
    form('chronic', { main: 'ربو', year: '2010' }),
    form('chronic', { main: 'x', listed }),
    form('medication', { main: 'وارفارين', dose: 'حبة', anticoagulant: true }),
    form('surgery', { main: 'استئصال زائدة', year: '2008', flagged: true }),
    form('family', { main: 'الأب: سكري' }),
    form('social', { main: 'مدخّن' }),
    form('pregnancy', { expectedDate: '2027-04-02' }),
  ])('an addition the contract takes ($type)', (filled) => {
    expect(problemsOf(filled, TODAY, null)).toEqual({});
    expect(AddHistoryItemRequest.safeParse(additionOf(filled)).error?.issues).toBeUndefined();
  });

  it('a list’s disease goes by its code, a typed one by its words', () => {
    const code = listed?.code;
    expect(additionOf(form('chronic', { main: 'x', listed }))).toMatchObject({ code });
    expect(additionOf(form('chronic', { main: 'x', listed }))).not.toHaveProperty('text');
    expect(additionOf(form('chronic', { main: 'ربو' }))).toEqual({
      type: 'chronic',
      text: 'ربو',
      flagged: false,
    });
  });

  it('only what changed, an emptied field as null, nothing when nothing did', () => {
    const before = formOfItem(PENICILLIN);
    expect(changeOf(before, before)).toEqual({});
    expect(changeOf({ ...before, reaction: '', severity: null }, before)).toEqual({
      reaction: null,
      severity: null,
    });
    const disease = formOfItem(CHRONIC);
    const change = changeOf({ ...disease, main: 'ربو', listed: null }, disease);
    expect(change).toEqual({ code: null, listVersion: null, text: 'ربو' });
    const parsed = ChangeHistoryItemRequest.safeParse({ ...change, expectVersion: 1 });
    expect(parsed.success).toBe(true);
  });

  it('«تنبيه» only where it changes something', () => {
    expect(flagMatters(WARFARIN)).toBe(false);
    expect(flagMatters(PENICILLIN)).toBe(false);
    expect(flagMatters(APPENDIX)).toBe(true);
    // Flagged, then marked an anticoagulant: a chip by itself, so nothing is sent.
    const warfarin = form('medication', { main: 'و', anticoagulant: true, flagged: true });
    expect(additionOf(warfarin).flagged).toBe(false);
  });
});

describe('what stops an editor', () => {
  it('a missing main field, a wrong or future year', () => {
    expect(problemsOf(form('allergy'), TODAY, null)).toEqual({ main: 'historyAgentMissing' });
    const year = (typed: string) =>
      problemsOf(form('chronic', { main: 'ربو', year: typed }), TODAY, null).year;
    expect(year('201')).toBe('historyYearWrong');
    expect(year('1850')).toBe('historyYearWrong');
    expect(year('2027')).toBe('historyYearFuture');
    expect(year('2026')).toBeUndefined();
  });

  it('an expected date missing or past, unless it stood', () => {
    expect(problemsOf(form('pregnancy'), TODAY, null)).toEqual({
      expectedDate: 'historyExpectedMissing',
    });
    const past = form('pregnancy', { expectedDate: '2026-12-01' });
    expect(problemsOf(past, TODAY, null)).toEqual({ expectedDate: 'historyExpectedPast' });
    expect(problemsOf(past, TODAY, past)).toEqual({});
  });
});

describe('a saved item takes its place', () => {
  const { items } = history();
  it('new first, changed where it stood, ended before the ended ones', () => {
    const added = { ...PENICILLIN, id: OLD_PILL.id.replace(/.$/, '0') };
    expect(withItem(items, added)[0]).toBe(added);
    const changed = { ...PREGNANCY, version: 2 };
    expect(withItem(items, changed).indexOf(changed)).toBe(items.indexOf(PREGNANCY));
    const ended = { ...PENICILLIN, ended: OLD_PILL.ended };
    const after = withItem(items, ended);
    expect(after).toHaveLength(items.length);
    expect(after.slice(-2)).toEqual([ended, OLD_PILL]);
  });
});
