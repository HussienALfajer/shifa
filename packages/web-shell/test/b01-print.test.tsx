// Slice B-01-07, printing the mouth (spec B-01b criterion 6; design/screens/dental-chart/print): the page
// that comes out is seen first, issued once with its number, printed again as it was issued, and
// prepared anew when the mouth changed under it.
import type { Schemas } from '@shifa/api-client-ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buttonNamed, closePage, dialog, hasButton, openPage } from './a05d-support.ts';
import { callsTo, VISIT_PAGE } from './a07-visit-support.ts';
import { HEAD, IMAGES, paper, printed, printer } from './a08-documents-support.ts';
import { COPY } from './b01-copy.ts';
import { MOUTH_API, pressIn, recorded, teethApi, teethPage } from './b01-teeth-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

let tray: ReturnType<typeof printer>;
beforeEach(() => {
  tray = printer();
});
afterEach(async () => {
  await closePage();
  tray.restore();
  vi.unstubAllGlobals();
});

const PREVIEW = `${MOUTH_API}/preview`;
const ISSUE = `${MOUTH_API}/issue`;
const PRINTS = `/api/clinical/documents/${HEAD.id}/prints`;
const PAGE = { kind: 'dental_chart', mouth: COPY } satisfies Partial<Schemas['PageData']>;
const VERSIONS = [{ tooth: 46, version: 2 }];

async function open(extra: { mayPrint?: boolean } = {}) {
  const server = recorded();
  Object.assign(server, { mayPrint: true, ...extra });
  const api = teethApi(server);
  api.answers[PREVIEW] = () =>
    json(200, {
      page: paper(PAGE),
      images: IMAGES,
      signing: { default: 'hand', imageAvailable: true },
      versions: VERSIONS,
    });
  api.answers[ISSUE] = () => json(200, { ...HEAD, kind: 'dental_chart' });
  api.answers[PRINTS] = () => json(200, printed(undefined, PAGE));
  await openPage(api, VISIT_PAGE);
  await flush(120);
  return api;
}
const openPrint = async () => {
  await pressIn(teethPage(), 'طباعة');
  await flush(40);
};
const issue = async () => {
  await click(buttonNamed(dialog(), 'أصدر واطبع'));
  await flush(80);
};
const page = () => dialog().querySelector('iframe')?.srcdoc ?? '';

describe('printing the mouth', () => {
  it('shows the very page, in grey too, and nothing goes to the printer before it is issued', async () => {
    const api = await open();
    await openPrint();
    expect(page()).toContain('مخطط الأسنان');
    expect(page()).toContain('إزالة القلح والتلميع');
    const colour = dialog().innerHTML;
    await pressIn(dialog(), 'أبيض وأسود');
    expect(dialog().innerHTML).not.toBe(colour);
    expect(tray.papers).toEqual([]);
    expect(callsTo(api, `POST ${ISSUE}`)).toBe(0);
  });

  it('issues it once with a number, prints it, and prints the issued one again', async () => {
    const api = await open();
    await openPrint();
    await issue();
    expect(api.bodies[ISSUE]?.[0]).toMatchObject({ signing: 'hand', versions: VERSIONS });
    expect(dialog().textContent).toContain(HEAD.number);
    expect(tray.papers).toHaveLength(1);
    await click(buttonNamed(dialog(), 'اطبع نسخة أخرى'));
    await flush(80);
    expect(tray.papers).toHaveLength(2);
    expect(callsTo(api, `POST ${ISSUE}`)).toBe(1);
  });

  it('prepares it again when the mouth changed meanwhile, to be looked at first', async () => {
    const api = await open();
    api.answers[ISSUE] = () => errorAnswer(409, 'stale');
    await openPrint();
    await issue();
    expect(dialog().textContent).toContain('تغيّر الفم بعد تجهيز الورقة');
    expect(callsTo(api, `POST ${PREVIEW}`)).toBe(2);
    expect(tray.papers).toEqual([]);
  });

  it('issues under the same command after a lost answer', async () => {
    const api = await open();
    let lost = true;
    api.answers[ISSUE] = () => {
      if (!lost) return json(200, { ...HEAD, kind: 'dental_chart' });
      lost = false;
      throw new TypeError('no network');
    };
    await openPrint();
    await issue();
    expect(tray.papers).toEqual([]);
    await issue();
    const ids = (api.bodies[ISSUE] as { commandId: string }[]).map((b) => b.commandId);
    expect(ids).toHaveLength(2);
    expect(ids[0]).toBe(ids[1]);
    expect(tray.papers).toHaveLength(1);
  });

  it('says that two merged records are to be settled first', async () => {
    const api = await open();
    api.answers[PREVIEW] = () => errorAnswer(409, 'teeth_unsettled');
    await openPrint();
    expect(dialog().textContent).toContain('المدمجين');
    expect(buttonNamed(dialog(), 'أصدر واطبع').disabled).toBe(true);
  });

  it('is not offered to who may not print', async () => {
    await open({ mayPrint: false });
    expect(hasButton(teethPage(), 'طباعة')).toBe(false);
  });
});
