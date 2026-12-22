// The rehearsal's load: open arrival (requests start on time whatever the answers do, as people
// do), one record per request, and its summary.
import { randomBytes, randomUUID } from 'node:crypto';
import { createRandom, generatePhone } from '@shifa/testing';
import type { Device } from './world.ts';

/** The browser's own limit on an answer (`ANSWER_MS`, packages/web-shell/src/deadline.ts). */
export const BROWSER_LIMIT_MS = 15_000;
/** Past the browser's limit, so a slower answer is measured and not just cut. */
const GIVE_UP_MS = 25_000;

export type Kind = 'board' | 'chart' | 'session' | 'write' | 'live';
export interface Hit {
  /** Milliseconds from the run's start. */
  at: number;
  ms: number;
  /** The HTTP status; 0 when the connection failed, -1 when nothing came in `GIVE_UP_MS`. */
  status: number;
  kind: Kind;
}

/** Seven random letters: thousands of charts, none a possible duplicate of another. */
const madeUpName = () =>
  Array.from(randomBytes(7), (byte) => 'بتثجحخدرزسشصضطعغفقكلمنه'.charAt(byte % 23)).join('');

export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class Load {
  /** Patients the API answered 201 for, and every id sent. */
  readonly acknowledged: string[] = [];
  readonly sent: string[] = [];
  readonly #random = createRandom(2026_12_23);
  readonly #base: () => string;
  readonly #devices: readonly Device[];

  constructor(base: () => string, devices: readonly Device[]) {
    this.#base = base;
    this.#devices = devices;
  }

  device(i: number): Device {
    const found = this.#devices[i % this.#devices.length];
    if (!found) throw new Error('no device');
    return found;
  }

  async hit(device: Device, kind: Kind, start: number, body?: unknown): Promise<Hit> {
    const path = {
      board: `/queue/today?branchId=${device.branchId}`,
      chart: `/patients/${device.chartId}`,
      session: '/auth/session',
      write: '/patients',
      live: '/health/live',
    }[kind];
    const began = performance.now();
    const at = Date.now() - start;
    let status: number;
    try {
      const res = await fetch(this.#base() + path, {
        method: kind === 'write' ? 'POST' : 'GET',
        signal: AbortSignal.timeout(GIVE_UP_MS),
        headers: {
          cookie: device.cookie,
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      await res.arrayBuffer();
      status = res.status;
    } catch (err) {
      status = err instanceof Error && err.name === 'TimeoutError' ? -1 : 0;
    }
    return { at, ms: performance.now() - began, status, kind };
  }

  async write(device: Device, start: number): Promise<Hit> {
    const id = randomUUID();
    this.sent.push(id);
    const hit = await this.hit(device, 'write', start, {
      id,
      givenName: madeUpName(),
      fatherName: null,
      familyName: madeUpName(),
      contactPhone: generatePhone(this.#random, 'SY'),
      sex: 'male',
      age: { value: 30, unit: 'years' },
      acknowledgedCandidateIds: [],
    });
    if (hit.status === 201) this.acknowledged.push(id);
    return hit;
  }

  /** 60 % the day's board, 15 % a chart, 15 % the session, 10 % a new patient. */
  #one(i: number, start: number): Promise<Hit> {
    const device = this.device(i * 37);
    const roll = (i * 7919) % 100;
    if (roll < 60) return this.hit(device, 'board', start);
    if (roll < 75) return this.hit(device, 'chart', start);
    if (roll < 90) return this.hit(device, 'session', start);
    return this.write(device, start);
  }

  /** `rps` requests a second for `seconds`, with `during` running beside them. */
  async run(rps: number, seconds: number, during?: () => Promise<void>): Promise<Hit[]> {
    const start = Date.now();
    const beside = during?.();
    const hits: Promise<Hit>[] = [];
    for (let i = 0; i < rps * seconds; i += 1) {
      const wait = start + (i * 1000) / rps - Date.now();
      if (wait > 2) await sleep(wait);
      hits.push(this.#one(i, start));
    }
    await beside;
    return Promise.all(hits);
  }
}

const percentile = (sorted: readonly number[], p: number) =>
  Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ?? 0);

export const ok = (hit: Hit) => hit.status >= 200 && hit.status < 300;

export function summary(hits: readonly Hit[]) {
  const statuses: Record<string, number> = {};
  for (const { status } of hits) {
    const name = status === -1 ? 'no answer' : status === 0 ? 'refused' : String(status);
    statuses[name] = (statuses[name] ?? 0) + 1;
  }
  const good = hits
    .filter(ok)
    .map((hit) => hit.ms)
    .sort((a, b) => a - b);
  return {
    requests: hits.length,
    statuses,
    p50: percentile(good, 0.5),
    p95: percentile(good, 0.95),
    p99: percentile(good, 0.99),
    slowestAnswer: Math.round(Math.max(0, ...hits.map((hit) => hit.ms))),
  };
}

export const between = (hits: readonly Hit[], from: number, to: number) =>
  hits.filter((hit) => hit.at >= from && hit.at < to);
