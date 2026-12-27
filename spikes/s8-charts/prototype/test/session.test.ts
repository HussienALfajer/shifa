import { describe, expect, it } from 'vitest';
import { toggleSurfaces, toggleWhole } from '../src/dental/model.ts';
import { check } from '../src/session/check.ts';
import { begin, finish, ready, report, type Session, start } from '../src/session/log.ts';
import { DENTIST, type State, SURGEON, type Task } from '../src/session/tasks.ts';

const task = (id: string): Task => {
  const found = [...DENTIST, ...SURGEON].find((t) => t.id === id);
  if (!found) throw new Error(id);
  return found;
};
const on = (id: string, change: (s: State) => State) => check(task(id), change(task(id).start));

describe('the tasks', () => {
  it('are ten for a dentist and six for a surgeon, and none is done before it starts', () => {
    expect(DENTIST).toHaveLength(10);
    expect(SURGEON).toHaveLength(6);
    for (const t of [...DENTIST, ...SURGEON]) {
      expect(check(t, t.goal), t.id).toMatchObject({ right: true, hazards: [] });
      if (!t.answer) expect(check(t, t.start).right, t.id).toBe(false);
    }
  });

  it('dictate every site of the quadrant, with a value of 10', () => {
    const t = task('D9');
    expect(Object.keys(t.goal.exam).length - Object.keys(t.start.exam).length).toBe(42);
    expect(t.goal.exam['47-buccal-D']?.depth).toBe(10);
    expect(t.goal.exam['47-lingual-D']?.depth).toBe(7);
    expect(t.goal.exam['41-buccal-M']?.depth).toBe(2);
  });

  it('ask for the three sites that became deeper', () => {
    expect(task('D10').answer).toHaveLength(3);
    expect(
      task('D10')
        .answer?.map((a) => a.words)
        .join(' '),
    ).toMatch(/17.*26.*36/);
  });
});

describe('the comparison', () => {
  it('tells a wrong tooth from a wrong surface', () => {
    const at = (n: number, s: 'O' | 'M') =>
      on('D1', (x) => ({ ...x, chart: toggleSurfaces(x.chart, n, 'existing', [s], 'caries') }));
    expect(at(36, 'O')).toMatchObject({ right: true });
    expect(at(37, 'O')).toMatchObject({ right: false, hazards: ['wrong-tooth'] });
    expect(at(36, 'M')).toMatchObject({ right: false, hazards: [] });
  });

  it('sees a wrong tooth behind another mistake, and one that lost its record', () => {
    const [d2, d7] = [
      on('D2', (x) => ({
        ...x,
        chart: toggleSurfaces(x.chart, 26, 'existing', ['M', 'O'], 'filling'),
      })),
      on('D7', (x) => ({ ...x, chart: toggleSurfaces(x.chart, 23, 'existing', ['M'], 'caries') })),
    ];
    expect(d2.hazards).toEqual(['wrong-tooth']);
    expect(d7.hazards).toEqual(['wrong-tooth']);
  });

  it('takes the gum exam with tooth 48 skipped or just left out', () => {
    const { goal } = task('D9');
    expect(check(task('D9'), { ...goal, skipped: [48] }).right).toBe(true);
    expect(check(task('D9'), goal).right).toBe(true);
  });

  it('marks missing recorded as extracted as dangerous, both ways', () => {
    const as = (id: string, n: number, w: 'missing' | 'extracted') =>
      on(id, (x) => ({ ...x, chart: toggleWhole(x.chart, n, 'existing', w) })).hazards;
    expect(as('D3', 12, 'extracted')).toEqual(['missing-or-extracted']);
    expect(as('D4', 46, 'missing')).toEqual(['missing-or-extracted']);
    expect(as('D4', 46, 'extracted')).toEqual([]);
  });

  it('marks a wrong side as dangerous, and takes two records for both sides', () => {
    const goal = (id: string) => task(id).goal.findings;
    expect(
      on('S1', (x) => ({ ...x, findings: goal('S1').map((f) => ({ ...f, side: 'right' })) })),
    ).toMatchObject({ right: false, hazards: ['wrong-side'] });
    expect(on('S6', (x) => x)).toMatchObject({ right: false, hazards: [] });
    // The right one added and the wrong one left.
    expect(on('S6', (x) => ({ ...x, findings: [...x.findings, ...goal('S6')] })).hazards).toEqual([
      'wrong-side',
    ]);
    const milder = goal('S1').map((f) => ({
      ...f,
      side: 'right' as const,
      pain: f.pain && { ...f.pain, intensity: 6 },
    }));
    expect(on('S1', (x) => ({ ...x, findings: milder })).hazards).toEqual(['wrong-side']);
    const two = goal('S5').flatMap((f) => [
      { ...f, side: 'right' as const },
      { ...f, id: 2, side: 'left' as const },
    ]);
    expect(on('S5', (x) => ({ ...x, findings: two })).right).toBe(true);
    const down = goal('S4').map((f) => ({
      ...f,
      pain: f.pain && { ...f.pain, to: { region: 'foot', side: 'right' as const } },
    }));
    expect(on('S4', (x) => ({ ...x, findings: down })).right).toBe(true);
    const at = (id: string, region: string) =>
      on(id, (x) => ({ ...x, findings: goal(id).map((f) => ({ ...f, region })) })).right;
    expect(at('S4', 'level-L5-S1')).toBe(true);
    expect(at('S1', 'patella')).toBe(true);
    expect(at('S3', 'level-L5-S1')).toBe(false);
  });
});

describe('the session', () => {
  const doing = (s: Session) => ready(start(s), 1000);
  const solved = (s: Session, id: string): Session => ({ ...s, state: task(id).goal });

  it('writes down right, helped, wrong, given up and timed out', () => {
    let s = begin('D1', 'laptop', 0);
    s = finish(solved(doing(s), 'D1'), 'done', 21_000);
    s = finish({ ...solved(doing(s), 'D2'), helps: 1, undos: 2 }, 'done', 5000);
    s = finish(doing(s), 'done', 5000);
    s = finish(doing(s), 'gave-up', 5000);
    s = finish(doing(s), 'timed-out', 900_000);
    expect(s.log.map((e) => e.result)).toEqual([
      'right',
      'helped',
      'wrong',
      'gave-up',
      'timed-out',
    ]);
    expect(s.log[0]?.seconds).toBe(20);
    expect(s.log[1]).toMatchObject({ helps: 1, undos: 2 });
    expect(s.log[4]?.seconds).toBe(300);
    expect(s.state).toBe(task('D6').start);
  });

  it('waits for the judgement of an answer that was spoken, with the clock stopped', () => {
    const s = { ...begin('D2', 'tablet', 0), at: 9, state: task('D10').start };
    const judged = finish(doing(s), 'done', 31_000);
    expect(judged.phase).toBe('judge');
    const end = finish(judged, 'done', 90_000, { missing: [], other: false });
    expect(end.log[0]).toMatchObject({ result: 'right', seconds: 30 });
    expect(end.phase).toBe('end');
    const half = finish(judged, 'done', 90_000, { missing: ['17-buccal-D'], other: false });
    expect(half.log[0]).toMatchObject({ result: 'wrong', missing: ['17-buccal-D'] });
  });

  it('counts the time from the chart being ready, and what was spent before a reload', () => {
    const s = { ...start(begin('D1', 'tablet', 0)), spent: 20_000 };
    expect(finish(ready(s, 50_000), 'gave-up', 60_000).log[0]?.seconds).toBe(30);
    expect(finish(s, 'gave-up', 60_000).log[0]?.seconds).toBe(20);
  });

  it('reports a code, never a name, and every answer', () => {
    const sent = JSON.parse(report(begin('S1', 'tablet', 0))) as Record<string, unknown>;
    expect(sent['participant']).toBe('S1');
    expect(Object.keys(sent)).toEqual([
      'spike',
      'version',
      'participant',
      'device',
      'date',
      'tasks',
      'answers',
    ]);
    expect(sent['answers']).toHaveLength(5);
  });
});
