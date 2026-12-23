// Slice A-07-14: «إرفاق ملف» and the tray above the pages as the owner approved `A07Attach` (2026-12-16;
// spec A-07 criteria 2, 22, 23, 52; gaps 21, 22; improvements 17, 18): files chosen and refused, the
// visit offered, the day's limit, the way to the server with its cuts and refusals, and the queue that
// goes on when the dialog is closed.
import 'fake-indexeddb/auto';
import { onlineManager } from '@tanstack/react-query';
import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { clearUploads } from '../src/clinical/files/queue-store.ts';
import { chooseOption } from './a04-book-support.tsx';
import { buttonNamed, dialog, hasButton, noDialog, one, toasts } from './a05d-support.ts';
import {
  choose,
  closeFiles,
  type FilesBench,
  filesBench,
  LIST_API,
  openFiles,
  until,
} from './a07-files-page.tsx';
import { fileOf, PATIENT, pdfOf } from './a07-files-support.ts';
import { VISIT_ID } from './a07-visit-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer } from './support.ts';

let bench: FilesBench | undefined;

afterEach(async () => {
  const session = bench?.api.session;
  await closeFiles();
  if (session?.tenantId) await clearUploads({ tenantId: session.tenantId, userId: session.userId });
});

async function openDialog(made: FilesBench) {
  bench = made;
  await openFiles(made);
  await until(() => hasButton(document, 'إرفاق ملف'), 'the button');
  await click(buttonNamed(document, 'إرفاق ملف'));
  await flush(80);
}

const go = () =>
  [...dialog().querySelectorAll<HTMLButtonElement>('button')].find((b) =>
    /^(ارفع|يُرفع)/.test(b.textContent.trim()),
  );
const MB = 1024 * 1024;

describe('choosing', () => {
  it('counts what is ready, and says why another is not taken', async () => {
    await openDialog(filesBench());
    expect(dialog().textContent).toContain(`إرفاق ملف: ${PATIENT.displayName}`);
    expect(go()?.disabled).toBe(true);
    await choose(dialog(), [
      pdfOf('cbc.pdf', 3),
      pdfOf('big.pdf', 1, 21 * MB),
      fileOf('IMG_1.heic', 'heic'),
      fileOf('notes.docx', 'text'),
    ]);
    const shown = dialog().textContent;
    expect(shown).toContain('cbc.pdf');
    expect(shown).toContain('أكبر من 20 MB');
    expect(shown).toContain('احفظها JPEG');
    expect(shown).toContain('المقبول: JPEG وPNG وWebP وPDF');
    expect(go()?.textContent).toContain('ارفع الملف');
    expect(go()?.disabled).toBe(false);
  });

  it('a file the device cannot read any more stops itself alone', async () => {
    await openDialog(filesBench());
    const lost = pdfOf('lost.pdf', 1);
    const gone = () => Promise.reject(new DOMException('gone', 'NotReadableError'));
    Object.assign(lost, { arrayBuffer: gone, slice: () => ({ arrayBuffer: gone }) });
    await choose(dialog(), [lost, pdfOf('cbc.pdf', 3)]);
    expect(dialog().textContent).toContain('lost.pdf');
    expect(go()?.textContent).toContain('ارفع الملف');
    expect(go()?.disabled).toBe(false);
  });

  it('takes ten at once and says that the rest were left', async () => {
    await openDialog(filesBench());
    await choose(
      dialog(),
      Array.from({ length: 11 }, (_, i) => pdfOf(`page-${String(i)}.pdf`, 1, 2000)),
    );
    expect(dialog().textContent).toContain('أُخذت أول 10 ملفات');
    expect(go()?.textContent).toContain('ارفع 10 ملفات');
  });

  it('says how many the day still takes, and that it takes no more', async () => {
    const made = filesBench();
    made.context.todayCount = 49;
    await openDialog(made);
    await choose(dialog(), [pdfOf('a.pdf', 1, 2000), pdfOf('b.pdf', 1, 2000)]);
    expect(one('[data-testid="attach-limit"]').textContent).toContain('1 من 50');
    expect(go()?.disabled).toBe(true);
    await closeFiles();
    const full = filesBench();
    full.context.todayCount = 50;
    await openDialog(full);
    expect(one('[data-testid="attach-limit"]').textContent).toContain('50 ملفًا لهذا المريض اليوم');
    expect(buttonNamed(dialog(), 'إلغاء').disabled).toBe(false);
  });
});

describe('sending', () => {
  it('attaches each with the shared type, date and visit, then closes and reads the list', async () => {
    const made = filesBench();
    made.context.visits = [
      { id: VISIT_ID, startedAt: new Date().toISOString(), doctorName: 'د. سامر' },
    ];
    await openDialog(made);
    await chooseOption(dialog(), 'النوع', 'تقرير');
    await choose(dialog(), [pdfOf('a.pdf', 1, 2000), pdfOf('b.pdf', 2, 3000)]);
    const go2 = go();
    if (!go2) throw new Error('no button');
    await click(go2);
    await until(noDialog, 'the dialog closes');
    expect(made.server.attached).toHaveLength(2);
    for (const { patientId, body } of made.server.attached) {
      expect(patientId).toBe(PATIENT.id);
      expect(body).toMatchObject({ type: 'outside_report', visitId: VISIT_ID });
    }
    expect(toasts()).toContain(`رُفع ملفان إلى ملف ${PATIENT.displayName}`);
    await flush(500);
    expect(made.api.calls.filter((c) => c === `GET ${LIST_API}`)).toHaveLength(2);
  });

  it('with no visit today offers the one the patient is in now, which the server finds', async () => {
    const made = filesBench();
    await openDialog(made);
    expect(dialog().textContent).toContain('زيارته الآن');
    await choose(dialog(), [pdfOf('a.pdf', 1, 2000)]);
    await click(buttonNamed(dialog(), 'ارفع الملف'));
    await until(noDialog, 'the dialog closes');
    expect(made.server.attached[0]?.body).not.toHaveProperty('visitId');
  });

  it('cut on the way: waits on the device, and goes on from where it was', async () => {
    const made = filesBench();
    let chunks = 0;
    made.server.before = (call) => {
      if (!call.includes('/chunks/')) return undefined;
      chunks += 1;
      if (chunks === 2) {
        onlineManager.setOnline(false);
        throw new TypeError('Failed to fetch');
      }
      return undefined;
    };
    await openDialog(made);
    await choose(dialog(), [pdfOf('long.pdf', 3, 3 * MB)]);
    await click(buttonNamed(dialog(), 'ارفع الملف'));
    await until(() => dialog().textContent.includes('انقطع الاتصال'), 'the cut');
    expect(dialog().textContent).toContain('يمكنك إغلاق النافذة');
    await click(buttonNamed(dialog(), 'إغلاق'));
    expect(noDialog()).toBe(true);
    await click(buttonNamed(document, 'ملف في الطابور'));
    expect(document.body.textContent).toContain(`إلى ملف ${PATIENT.displayName}`);
    expect(document.body.textContent).toContain('الملفات تنتظر على هذا الجهاز');
    await act(async () => {
      onlineManager.setOnline(true);
      await Promise.resolve();
    });
    await until(() => made.server.attached.length === 1, 'the file is attached');
    const [kept] = [...made.server.uploads.values()];
    expect(kept?.committed).toBe(true);
    // Every byte once: the first chunk was not sent again.
    expect(made.server.calls.filter((c) => c.endsWith('/chunks/0'))).toHaveLength(1);
  });

  it('refused: says why, keeps the file, and sends it when asked again', async () => {
    const made = filesBench();
    made.server.before = (call) =>
      call === 'POST /files/uploads'
        ? errorAnswer(429, 'attachments_daily_limit', { dailyLimit: 50 })
        : undefined;
    await openDialog(made);
    await choose(dialog(), [pdfOf('a.pdf', 1, 2000)]);
    await click(buttonNamed(dialog(), 'ارفع الملف'));
    await until(() => dialog().textContent.includes('بلغ هذا المريض حد اليوم'), 'the refusal');
    made.server.before = () => undefined;
    const again = [...dialog().querySelectorAll('button')].find((b) =>
      b.textContent.includes('أعد المحاولة'),
    );
    if (!again) throw new Error('no retry');
    await click(again);
    await until(() => made.server.attached.length === 1, 'the file is attached');
  });
});
