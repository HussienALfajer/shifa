// How an export that is being made is followed (slice A-12-06; spec A-12 criterion 36): it alone is
// asked for, more slowly with time and then no more; the whole page is read again once it ended.
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { waitBefore } from '../src/clinic-export/data.ts';
import { buttonNamed, closePage, one, openPage } from './a05d-support.ts';
import {
  EXPORT_API,
  EXPORT_PAGE,
  exportApi,
  exportPage,
  JOB_ID,
  job,
} from './a12-export-support.ts';
import { NOW } from './a12-reporting-support.ts';
import { click, flush } from './render.tsx';
import { type FakeApi, json } from './support.ts';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.parse(NOW) });
});
afterEach(async () => {
  vi.restoreAllMocks();
  await closePage();
  vi.useRealTimers();
});

const ONE = `${EXPORT_API}/${JOB_ID}`;
const card = () => one('[data-testid="export-job"]').textContent;
const asks = (api: FakeApi, path: string) => api.calls.filter((c) => c === `GET ${path}`).length;

it('more slowly, and then no more', () => {
  expect(waitBefore(0)).toBe(5_000);
  expect(waitBefore(24)).toBe(30_000);
  expect(waitBefore(44)).toBeNull();
});

it('by itself and alone; the page is read again once it ended', async () => {
  const api = exportApi(exportPage({ current: job('running') }));
  // The looks are waited for by hand; every other timer runs as it is.
  const looks: (() => void)[] = [];
  const real = globalThis.setTimeout;
  vi.spyOn(globalThis, 'setTimeout').mockImplementation((fn: () => void, ms?: number) => {
    if (ms !== 5_000) return real(fn, ms);
    looks.push(fn);
    return real(() => undefined, 0);
  });
  const look = async () => {
    await act(async () => {
      looks.at(-1)?.();
      await Promise.resolve();
    });
    await flush(50);
  };
  await openPage(api, EXPORT_PAGE);
  api.answers[ONE] = () => json(200, job('running', { progressPct: 71 }));
  await look();
  expect(card()).toContain('71 بالمئة');
  expect([asks(api, ONE), asks(api, EXPORT_API)]).toEqual([1, 1]);
  api.answers[ONE] = () => json(200, job('ready'));
  api.answers[EXPORT_API] = () => json(200, exportPage({ current: job('ready') }));
  await look();
  expect(card()).toContain('التصدير جاهز');
  expect([asks(api, ONE), asks(api, EXPORT_API)]).toEqual([2, 2]);
});

it('again when the person asks', async () => {
  const api = exportApi(exportPage({ current: job('running') }));
  await openPage(api, EXPORT_PAGE);
  await click(buttonNamed(document, 'حدّث الحال'));
  await flush(50);
  expect(asks(api, EXPORT_API)).toBe(2);
});
