// Downloading an export's parts (slice A-12-06; spec A-12 criteria 37, 38): in ranges, on from where
// the line was cut, through another link when the first ran out, and nothing kept for anyone else.
import { onlineManager } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createShellClient } from '../src/client.ts';
import { forgetOthers, keptShare, readPart, SLICE_BYTES } from '../src/clinic-export/download.ts';
import { must } from './a03-support.ts';
import { buttonNamed, closePage, one, openPage } from './a05d-support.ts';
import {
  EXPORT_API,
  EXPORT_PAGE,
  exportApi,
  exportPage,
  JOB_ID,
  job,
  part,
  servePart,
  suspendedOwner,
} from './a12-export-support.ts';
import { at, NOW } from './a12-reporting-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

const SIZE = SLICE_BYTES * 2 + 1000;
const BYTES = Uint8Array.from({ length: SIZE }, (_, i) => i % 251);
const PART = part(1, SIZE);
const ready = () => exportPage({ current: job('ready', { parts: [PART, part(2, SIZE)] }) });

let saved: { name: string; blob: Blob }[] = [];
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.parse(NOW) });
  saved = [];
  let last: Blob | undefined;
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
    last = blob as Blob;
    return 'blob:part';
  });
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    if (last) saved.push({ name: this.download, blob: last });
  });
});
afterEach(async () => {
  await closePage();
  forgetOthers('nobody', null);
  onlineManager.setOnline(true);
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const press = async (name: string) => {
  await click(buttonNamed(document, name));
  await flush(200);
};
const same = async (blob: Blob | undefined) => {
  const got = new Uint8Array(await must(blob, 'saved part').arrayBuffer());
  expect(got.length).toBe(SIZE);
  expect(got.every((b, i) => b === BYTES[i])).toBe(true);
};

describe('a part', () => {
  it('comes whole in ranges and is saved under its own name', async () => {
    const api = exportApi(ready());
    const seen = servePart(api, 1, BYTES);
    await openPage(api, EXPORT_PAGE);
    api.answers[EXPORT_API] = () =>
      json(
        200,
        exportPage({
          current: job('ready', {
            parts: [{ ...PART, downloadedAt: at('10:30') }, part(2, SIZE)],
          }),
        }),
      );
    await press('نزّل الجزء 1');
    expect(seen.links).toBe(1);
    expect(seen.ranges).toEqual([
      `bytes=0-${String(SLICE_BYTES - 1)}`,
      `bytes=${String(SLICE_BYTES)}-${String(SLICE_BYTES * 2 - 1)}`,
      `bytes=${String(SLICE_BYTES * 2)}-${String(SIZE - 1)}`,
    ]);
    expect(saved.map((s) => s.name)).toEqual(['shifa-export-2026-12-02.zip.001']);
    await same(saved[0]?.blob);
    expect(one('[data-testid="export-part"]').textContent).toContain('نُزّل');
    expect(buttonNamed(document, 'نزّل ثانية الجزء 1')).toBeDefined();
  });

  it('cut on the way goes on from where it stopped', async () => {
    const api = exportApi(ready());
    const seen = servePart(api, 1, BYTES, { lose: SLICE_BYTES });
    await openPage(api, EXPORT_PAGE);
    await press('نزّل الجزء 1');
    expect(document.body.textContent).toContain('انقطع التنزيل');
    expect(saved).toEqual([]);
    await press('أكمل التنزيل الجزء 1');
    // The first range was not asked for again.
    expect(seen.ranges.filter((r) => r.startsWith('bytes=0-'))).toHaveLength(1);
    await same(saved[0]?.blob);
  });

  it('asks for another link when the first ran out', async () => {
    const api = exportApi(ready());
    const seen = servePart(api, 1, BYTES, { expireAt: SLICE_BYTES });
    await openPage(api, EXPORT_PAGE);
    await press('نزّل الجزء 1');
    expect(seen.links).toBe(2);
    await same(saved[0]?.blob);
  });

  it('gone, or the storage away, is said and nothing is saved', async () => {
    for (const [answer, words] of [
      [errorAnswer(410, 'expired'), 'لم يعد هذا الجزء موجودًا'],
      [errorAnswer(503, 'storage_unavailable'), 'خدمة التخزين لا تجيب'],
      [errorAnswer(403, 'not_starter'), 'لم يُفتح التنزيل'],
      [errorAnswer(403, 'forbidden'), 'هذا التصدير يضم السجل الطبي، وحسابك لا يقرؤه الآن.'],
    ] as const) {
      const api = exportApi(ready());
      api.answers[`${EXPORT_API}/${JOB_ID}/parts/1/link`] = () => answer.clone();
      await openPage(api, EXPORT_PAGE);
      await press('نزّل الجزء 1');
      expect(document.body.textContent).toContain(words);
      expect(saved).toEqual([]);
      await closePage();
    }
  });

  /** The page of a ready export whose link to part 1 is refused as `forbidden`. */
  const forbidden = async (
    extra: Parameters<typeof job>[1] = {},
    session?: Parameters<typeof exportApi>[1],
  ) => {
    const page = exportPage({ current: job('ready', { parts: [PART], ...extra }) });
    const api = exportApi(page, session);
    api.answers[`${EXPORT_API}/${JOB_ID}/parts/1/link`] = () => errorAnswer(403, 'forbidden');
    await openPage(api, EXPORT_PAGE);
    return api;
  };

  it('of a clinical export refused: what to do next, and nothing that loses it', async () => {
    await forbidden();
    await press('نزّل الجزء 1');
    const said = one('[data-kind="clinical"]').textContent;
    expect(said).toContain('«الفريق»');
    // Today's counts even when it is deleted, and another needs no deletion.
    expect(said).toContain('من الغد');
    expect(said).not.toContain('حذف');
  });

  it('of a clinical export in a suspended clinic: to contact Shifa, for «الفريق» is shut', async () => {
    await forbidden({}, suspendedOwner());
    await press('نزّل الجزء 1');
    const said = one('[data-kind="clinical"]').textContent;
    expect(said).toContain('تواصل مع شفاء');
    expect(said).not.toContain('من صفحتك في «الفريق»');
  });

  it('refused without clinical content says nothing of the medical record', async () => {
    await forbidden({ clinical: false });
    await press('نزّل الجزء 1');
    expect(one('[data-kind="refused"]').textContent).toContain('لم يُفتح التنزيل');
    expect(document.body.textContent).not.toContain('هذا التصدير يضم السجل الطبي');
  });

  it('refused since the owner role ended: the page says so, downloaded before or not', async () => {
    const api = await forbidden({ parts: [{ ...PART, downloadedAt: at('10:30') }] });
    api.answers[EXPORT_API] = () => errorAnswer(403, 'forbidden');
    await press('نزّل ثانية الجزء 1');
    expect(document.querySelector('[data-testid="export-part"]')).toBeNull();
    expect(document.body.textContent).not.toContain('هذا التصدير يضم السجل الطبي');
  });

  it('kept for whoever asked, and for nobody after them', async () => {
    const api = exportApi(ready());
    servePart(api, 1, BYTES, { lose: SLICE_BYTES });
    const shell = createShellClient({ baseUrl: 'http://shell.test/api', fetch: api.fetch });
    const end = await readPart(shell.api, {
      owner: 'first',
      id: JOB_ID,
      part: PART,
      signal: new AbortController().signal,
      onShare: () => undefined,
    });
    expect(end.kind).toBe('cut');
    expect(keptShare('first', JOB_ID, PART)).toBeGreaterThan(0);
    expect(keptShare('second', JOB_ID, PART)).toBe(0);
    expect(keptShare('first', JOB_ID, PART)).toBe(0);
  });
});
