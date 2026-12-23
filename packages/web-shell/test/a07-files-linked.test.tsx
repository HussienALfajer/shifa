// Slice A-07-14: the files where they belong (spec A-07 criteria 2, 22, 24, 28, 52): «ملفات الزيارة» on
// the visit, «الملفات» and the timeline's file rows on «ملف المريض», who sees which, and the one
// (audited) read again after a change made here.
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { clearUploads } from '../src/clinical/files/queue-store.ts';
import { ID } from './a03-support.ts';
import {
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  one,
  openPage,
} from './a05d-support.ts';
import {
  CHART_PAGE,
  type ChartRole,
  clinicalCalls,
  PAPER,
  PATIENT as REEM,
  recordApi,
  SUMMARY_API,
  summary,
  TIMELINE_API,
} from './a07-chart-support.ts';
import { choose, until } from './a07-files-page.tsx';
import { attachment, context, fileServer, PATIENT, pdfOf } from './a07-files-support.ts';
import {
  a07Api,
  a07Session,
  callsTo,
  signedVisit,
  VISIT_API,
  VISIT_ID,
  VISIT_PAGE,
  visit,
} from './a07-visit-support.ts';
import { click, flush } from './render.tsx';
import { type FakeApi, json } from './support.ts';

const UPLOAD = 'clinical.attachments.upload';
const lists = (patientId: string) => `/api/clinical/patients/${patientId}/attachments`;
let opened: FakeApi | undefined;

afterEach(async () => {
  await closePage();
  const session = opened?.session;
  if (session?.tenantId) await clearUploads({ tenantId: session.tenantId, userId: session.userId });
});

/** Files taken and read over `api`, whose member may attach. */
function withFiles(api: FakeApi, patientId: string, files = [attachment(1)]) {
  opened = api;
  const server = fileServer();
  if (api.session && !api.session.permissions.includes(UPLOAD))
    api.session = { ...api.session, permissions: [...api.session.permissions, UPLOAD] };
  api.answers[lists(patientId)] = () =>
    json(200, { items: files, hiddenCount: null, allowed: ['attach'] });
  api.answers[`/api/clinical/patients/${patientId}/attach-context`] = () => json(200, context());
  for (const file of [...files, PAPER]) {
    api.answers[`/api/clinical/attachments/${file.id}/link`] = () =>
      json(200, { url: '/api/files/content/token', expiresAt: '2099-01-01T00:00:00.000Z' });
    api.answers[`/api/clinical/attachments/${file.id}/thumbnail`] = () =>
      new Response(new Uint8Array([0xff, 0xd8, 0xff]));
  }
  api.answers['/api/files/content/token'] = () => new Response(new Uint8Array([0xff, 0xd8, 0xff]));
  const { fetch } = api;
  api.fetch = async (request) => (await server.answer(request)) ?? fetch(request);
  return server;
}

async function attachOne(root: ParentNode) {
  await click(buttonNamed(root, 'إرفاق ملف'));
  await flush(80);
  await choose(dialog(), [pdfOf('cbc.pdf', 2, 2000)]);
  await click(buttonNamed(dialog(), 'ارفع الملف'));
  await until(noDialog, 'the dialog closes');
}

const card = () => one('[data-testid="visit-files"]');

describe('«ملفات الزيارة»', () => {
  it('attaches with this visit, and reads the visit once again', async () => {
    const api = a07Api('doctor', visit({ allowed: ['edit_note', 'sign', 'attach'] }));
    const server = withFiles(api, PATIENT.id);
    await openPage(api, VISIT_PAGE);
    expect(card().textContent).toContain('لا ملفات على هذه الزيارة');
    const before = callsTo(api, `GET ${VISIT_API}`);
    const late = attachment(2, { fileName: 'cbc.pdf', visitId: VISIT_ID });
    api.answers[VISIT_API] = () =>
      json(200, visit({ allowed: ['edit_note', 'sign', 'attach'], attachments: [late] }));
    await attachOne(card());
    expect(server.attached.map((a) => a.body.visitId)).toEqual([VISIT_ID]);
    await until(() => card().textContent.includes('cbc.pdf'), 'the file on the card');
    await flush(600);
    expect(callsTo(api, `GET ${VISIT_API}`)).toBe(before + 1);
  });

  it('opens a file in the viewer, among the visit’s own', async () => {
    const files = [
      attachment(1, { visitId: VISIT_ID }),
      attachment(2, { visitId: VISIT_ID, afterSigning: true }),
    ];
    const api = a07Api('doctor', signedVisit({ attachments: files }));
    withFiles(api, PATIENT.id, files);
    await openPage(api, VISIT_PAGE);
    expect(card().textContent).toContain('أُضيف بعد التوقيع');
    // Signed, and the server did not offer it: nothing to attach here.
    expect(hasButton(card(), 'إرفاق ملف')).toBe(false);
    await click(buttonNamed(card(), 'عرض'));
    await flush(100);
    expect(dialog().textContent).toContain('1 من 2');
    expect(callsTo(api, `GET ${lists(PATIENT.id)}`)).toBe(0);
  });
});

describe('«الملفات» on the chart', () => {
  const open = async (role: ChartRole, search: string, shown = {}) => {
    const api = recordApi(role, shown);
    withFiles(api, REEM);
    api.answers[SUMMARY_API] = () => json(200, summary({ allowed: ['attach'] }));
    await openPage(api, `${CHART_PAGE}${search}`);
    await flush(80);
    return api;
  };

  it('shows the files, and reads the list and the timeline again after one is attached', async () => {
    const api = await open('doctor', '?tab=files');
    expect(document.body.textContent).toContain('الملفات · 1');
    const before = callsTo(api, `GET ${lists(REEM)}`);
    await attachOne(document);
    await flush(600);
    expect(callsTo(api, `GET ${lists(REEM)}`)).toBe(before + 1);
    // Not read before its tab was shown, so not now either.
    expect(callsTo(api, `GET ${TIMELINE_API}`)).toBe(0);
    await click(
      [...document.querySelectorAll<HTMLElement>('[role="tab"]')].find((t) =>
        t.textContent.includes('السجل السريري'),
      ) ?? document.body,
    );
    await flush(80);
    expect(callsTo(api, `GET ${TIMELINE_API}`)).toBe(1);
    await attachOne(one('[data-testid="chart-timeline"]'));
    await flush(600);
    expect(callsTo(api, `GET ${TIMELINE_API}`)).toBe(2);
  });

  it('a file’s row of the timeline opens it', async () => {
    const api = await open('doctor', '');
    await click(buttonNamed(one('[data-testid="chart-timeline"]'), 'عرض'));
    await flush(100);
    expect(dialog().textContent).toContain('cbc.pdf');
    expect(callsTo(api, `POST /api/clinical/attachments/${PAPER.id}/link`)).toBe(1);
  });

  it('the receptionist: what they attached, by name, and nothing that is clinical', async () => {
    const api = await open('receptionist', '?tab=files');
    expect(document.body.textContent).toContain('لا ترى محتوى الملفات بعد رفعها');
    expect(document.body.textContent).toContain('paper-1.jpg');
    expect(clinicalCalls(api)).toEqual([`GET ${lists(REEM)}`]);
  });

  it('the owner whose clinical reading is off: told so, and no list asked for', async () => {
    const api = await open('owner', '?tab=files');
    expect(one('[data-testid="record-denied"]').textContent).toContain('السجل السريري مغلق للمالك');
    expect(clinicalCalls(api)).toEqual([]);
  });

  it('a chart merged into another leads there', async () => {
    const api = await open('doctor', '?tab=files', {
      mergedInto: { id: ID(44), fileNumber: 1044 },
    });
    expect(one('[data-testid="record-merged"]').textContent).toContain('1044');
    expect(clinicalCalls(api)).toEqual([]);
  });

  it('support sees the files and attaches nothing', async () => {
    const api = recordApi('support');
    withFiles(api, REEM);
    api.session = a07Session('support');
    api.session = {
      ...api.session,
      permissions: [...api.session.permissions, 'patients.view'],
    };
    api.answers[lists(REEM)] = () =>
      json(200, { items: [attachment(1, { allowed: [] })], hiddenCount: null, allowed: [] });
    await openPage(api, `${CHART_PAGE}?tab=files`);
    await flush(80);
    expect(document.body.textContent).toContain('الملفات · 1');
    expect(hasButton(document, 'إرفاق ملف')).toBe(false);
  });
});
