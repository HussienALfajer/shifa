// What one member or clinic may hold of the process (slice A-07-08, security review): commits take
// turns between clinics, and a file on its way to a reader holds a place until the reader is done,
// goes away or stops taking.
import { setTimeout as wait } from 'node:timers/promises';
import { describe, expect, it } from 'vitest';
import { OPENINGS, Openings } from '../../src/modules/files/openings.ts';
import { Turns } from '../../src/modules/files/turns.ts';

describe('turns', () => {
  /** Work that ends when told to; `order` tells who began, in order. */
  function desk(turns: Turns) {
    const order: string[] = [];
    const ends: (() => void)[] = [];
    const ask = (clinic: string) =>
      turns.take(clinic, () => {
        order.push(clinic);
        return new Promise<void>((end) => ends.push(end));
      });
    const endOne = async () => {
      ends.shift()?.();
      await wait(0);
    };
    return { order, ask, endOne };
  }

  it('a clinic’s many files hold another clinic’s back by one at most', async () => {
    const { order, ask, endOne } = desk(new Turns(2, 12));
    const all = [...Array.from({ length: 10 }, () => ask('a')), ask('b'), ask('c')];
    expect(order).toEqual(['a', 'a']);
    for (let i = 0; i < 3; i += 1) await endOne();
    expect(order).toEqual(['a', 'a', 'b', 'a', 'c']);
    for (let i = 0; i < 9; i += 1) await endOne();
    await Promise.all(all);
    expect(order.length).toBe(12);
  });

  it('beyond its share a clinic is told to come back; others still wait', async () => {
    const { ask, endOne } = desk(new Turns(1, 2));
    const held = [ask('a'), ask('a'), ask('a')];
    await expect(ask('a')).rejects.toThrow('Service Unavailable');
    held.push(ask('b'));
    for (let i = 0; i < 4; i += 1) await endOne();
    await Promise.all(held);
    // Work that fails gives its place back.
    const turns = new Turns(1, 1);
    await expect(turns.take('a', () => Promise.reject(new Error('x')))).rejects.toThrow('x');
    expect(await turns.take('a', () => Promise.resolve(1))).toBe(1);
  });
});

describe('openings', () => {
  const aborted: string[] = [];
  const source = (name: string, segments = 3) =>
    async function* (signal: AbortSignal): AsyncGenerator<Buffer> {
      signal.addEventListener('abort', () => aborted.push(name));
      for (let i = 0; i < segments; i += 1) yield await Promise.resolve(Buffer.alloc(1000, i));
    };
  const limits = { ofMember: 2, ofProcess: 3, idleMs: 60 };

  it('gives the whole file and its place back', async () => {
    const openings = new Openings({ ...limits, idleMs: 5000 });
    for (let i = 0; i < 5; i += 1) {
      const chunks: Buffer[] = [];
      for await (const c of await openings.open('m', source('whole'))) chunks.push(c as Buffer);
      expect(Buffer.concat(chunks).length).toBe(3000);
    }
  });

  it('a member has a few at once, the process some more, and a reader gone frees its place', async () => {
    const openings = new Openings({ ...limits, idleMs: 5000 });
    const first = await openings.open('m', source('first'));
    await openings.open('m', source('second'));
    await expect(openings.open('m', source('x'))).rejects.toThrow('Service Unavailable');
    await openings.open('n', source('third'));
    await expect(openings.open('n', source('x'))).rejects.toThrow('Service Unavailable');
    first.destroy();
    await wait(5);
    expect(aborted).toContain('first');
    await openings.open('m', source('fourth'));
  });

  it('a reader that takes nothing is cut off; a source that fails is the request’s error', async () => {
    const openings = new Openings(limits);
    const stuck = await openings.open('m', source('stuck', 50));
    const cut = new Promise((resolve) => stuck.once('error', resolve));
    expect(await cut).toMatchObject({ message: 'the reader of a file stopped' });
    expect(aborted).toContain('stuck');
    async function* broken(): AsyncGenerator<Buffer> {
      yield await Promise.reject<Buffer>(new Error('gone'));
    }
    for (let i = 0; i < 4; i += 1) {
      await expect(openings.open('m', broken)).rejects.toThrow('gone');
    }
    expect(OPENINGS.ofMember).toBeLessThan(OPENINGS.ofProcess);
  });
});
