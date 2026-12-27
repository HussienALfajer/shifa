// What keeps the reports from taking the server (slice A-12-02, security review H1, M2): the turns
// of the long ones, and a member's reads in a minute.
import { REPORT_LIMITS } from '@shifa/contracts';
import { describe, expect, it } from 'vitest';
import type { TenantDb } from '../../src/access/index.ts';
import { ReportReads } from '../../src/modules/reports/report-reads.ts';
import type { Who } from '../../src/modules/reports/report-scope.ts';
import { ReportsService } from '../../src/modules/reports/reports.service.ts';
import { Turns } from '../../src/modules/reports/turns.ts';
import { ApiError } from '../../src/platform/errors.ts';

/** Work that runs until it is let go. */
function held() {
  const started: string[] = [];
  const end = new Map<string, () => void>();
  const work = (name: string) => () =>
    new Promise<string>((resolve) => {
      started.push(name);
      end.set(name, () => {
        resolve(name);
      });
    });
  return { started, work, let: (name: string) => end.get(name)?.() };
}

const settled = () => new Promise((resolve) => setImmediate(resolve));

describe('Turns', () => {
  it('runs so many at once, fewer of one owner, the rest in their order', async () => {
    const turns = new Turns({ all: 3, each: 2, waiting: 9 }, () => new Error('full'));
    const h = held();
    const all = ['a1', 'a2', 'a3', 'b1', 'b2', 'c1'].map((n) =>
      turns.run(n.slice(0, 1), h.work(n)),
    );
    await settled();
    // The third of A waits for A; B takes the last place.
    expect(h.started).toEqual(['a1', 'a2', 'b1']);
    h.let('b1');
    await settled();
    expect(h.started).toEqual(['a1', 'a2', 'b1', 'b2']);
    h.let('a1');
    await settled();
    expect(h.started.at(-1)).toBe('a3');
    for (const name of ['a2', 'a3', 'b2']) h.let(name);
    await settled();
    h.let('c1');
    expect(await Promise.all(all)).toEqual(['a1', 'a2', 'a3', 'b1', 'b2', 'c1']);
  });

  it('leaves places to wait for the other clinics', async () => {
    const turns = new Turns({ all: 1, each: 1, waiting: 2 }, () => new Error('full'));
    const h = held();
    const first = turns.run('a', h.work('a1'));
    const second = turns.run('a', () => Promise.resolve('a2'));
    await expect(turns.run('a', h.work('a3'))).rejects.toThrow('full');
    const other = turns.run('b', () => Promise.resolve('b1'));
    h.let('a1');
    expect(await Promise.all([first, second, other])).toEqual(['a1', 'a2', 'b1']);
  });

  it('refuses past those who may wait, and a failure gives its place back', async () => {
    const turns = new Turns({ all: 1, each: 1, waiting: 1 }, () => new Error('full'));
    const h = held();
    const first = turns.run('a', h.work('first'));
    const second = turns.run('b', () => Promise.reject(new Error('broken')));
    await expect(turns.run('c', h.work('third'))).rejects.toThrow('full');
    h.let('first');
    await first;
    await expect(second).rejects.toThrow('broken');
    expect(await turns.run('c', () => Promise.resolve(1))).toBe(1);
  });
});

describe('a member’s reads', () => {
  it('are so many in a minute, then 429, and again the next minute', async () => {
    let now = Date.UTC(2026, 11, 24);
    const read = () => Promise.resolve({});
    const tenants = { read } as unknown as TenantDb;
    const clock = { now: () => new Date(now) };
    const service = new ReportsService(tenants, clock, new ReportReads(tenants, clock));
    const as = (userId: string) => ({ scope: { tenantId: 't', userId } }) as Who;
    for (let n = 0; n < REPORT_LIMITS.readsPerMinute; n += 1) await service.home(as('me'), {});
    const refused = await service.report(as('me'), 'revenue', {}).catch((err: unknown) => err);
    expect(refused).toBeInstanceOf(ApiError);
    expect((refused as ApiError).getStatus()).toBe(429);
    await service.home(as('another'), {});
    now += 60_000;
    await service.home(as('me'), {});
  });
});
