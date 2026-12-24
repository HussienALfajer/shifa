// Spec A-08 criteria 22, 28, 30, 35, 50 (slice A-08-04, part 1; ADR-0058): a document is issued and
// printed while the PDF service is down, and its copy follows by itself; the copy is of what was
// frozen, stays as it is after the letterhead changes and says who may open it; a cancelled one is
// made again with «ملغاة». The pictures travel inside the answers, never to support.
import { createHash } from 'node:crypto';
import { DRUGS_2026_1 } from '@shifa/clinical-templates';
import { startGarage, type TestGarage } from '@shifa/storage/testing';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { TenantDb } from '../../src/access/index.ts';
import { DocumentPictures } from '../../src/modules/clinical/document-paper.ts';
import { DocumentPdfs, waitAfter } from '../../src/modules/clinical/document-pdfs.ts';
import { PUBLISHED_CONTENT } from '../../src/modules/clinical-lists/index.ts';
import { StoredFiles } from '../../src/modules/files/index.ts';
import { PdfRenderer } from '../../src/modules/print/index.ts';
import { CLOCK, type Clock } from '../../src/platform/clock.ts';
import { setMyPatientsOnly, supportTabOn } from '../patients/reads-support.ts';
import { printProfileBody, printSettingsBody } from '../print/bodies.ts';
import {
  savedProfile,
  savedSettings,
  saveProfile,
  saveSettings,
  sentImage,
  sentLogo,
} from '../print/support.ts';
import { type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { enableList } from './diagnoses-support.ts';
import { type FakePdfService, startFakePdfService } from './pdf-service.ts';
import {
  cancelRaw,
  documentOf,
  draftOf,
  freeLine,
  issuedOf,
  previewed,
  previewRaw,
  refused,
  visitFor,
} from './prescriptions-support.ts';
import {
  blankRaw,
  blankSheet,
  fileRaw,
  filesOfDocuments,
  keptCopies,
  pdfRow,
  printOf,
  printRaw,
} from './prints-support.ts';
import { clinicalAudit } from './support.ts';

let garage: TestGarage;
let service: FakePdfService;
let w: DayWorld;
let doctor: Member;
let other: Member;
let tab: string;
let copies: DocumentPdfs;

const PNG = expect.stringMatching(/^data:image\/png;base64,/) as string;
const NAME = 'عيادة الورق الأول';

beforeAll(async () => {
  [garage, service] = await Promise.all([startGarage(), startFakePdfService()]);
  w = await dayWorld(2027_04_02, {
    storage: garage.config,
    pdf: service.config,
    forwardLogs: true,
    clinicalContent: { ...PUBLISHED_CONTENT, drugs: [DRUGS_2026_1] },
  });
  copies = w.world.app.app.get(DocumentPdfs);
  doctor = await w.doctor();
  other = await w.doctor();
  ({ tab } = await supportTabOn(w.world, w.clinic));
  await enableList('drugs', '2026.1');
  const logo = { fileId: (await sentLogo(w, w.owner)).fileId };
  const settings = printSettingsBody(0);
  const branding = { ...settings.branding, printedName: NAME, logo };
  savedSettings(await saveSettings(w, w.owner, { ...settings, branding }));
  const signature = { fileId: await sentImage(w, doctor.cookie, 'signature'), clean: true };
  const stamp = { fileId: await sentImage(w, doctor.cookie, 'stamp'), clean: false };
  savedProfile(
    await saveProfile(w, doctor.cookie, { ...printProfileBody(0), signature, stamp }),
  );
}, 240_000);

afterAll(async () => {
  await w.world.app.app.close();
  await Promise.all([garage.stop(), service.stop()]);
});

async function dotsOf(url: string | null) {
  const picture = sharp(Buffer.from(must(url).split(',')[1] ?? '', 'base64'));
  const [{ width }, { isOpaque }] = await Promise.all([picture.metadata(), picture.stats()]);
  return { width, isOpaque };
}
function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('missing');
  return value;
}

const SAID = 'منقوع البابونج المركز';
async function paper(signing: 'image' | 'hand' = 'image', by = doctor) {
  const visit = await visitFor(w, by);
  const head = await issuedOf(w, by.cookie, visit.visitId, [freeLine(SAID)], { signing });
  return { ...visit, id: head.id, number: head.number };
}
const opened = async (documentId: string) =>
  (await clinicalAudit(w.clinic.clinicId, 'clinical.document_opened')).filter(
    (r) => (r.data as { documentId?: string }).documentId === documentId,
  );

describe('the copy kept with a document (criterion 22)', () => {
  it('follows the issue, of the frozen page with its pictures', async () => {
    const { id, number } = await paper();
    await copies.settled();
    const { document } = await documentOf(w, doctor.cookie, id);
    expect(document.storedCopy).toBe('ready');
    const page = service.pages.at(-1) ?? '';
    expect(page).toContain(SAID);
    expect(page).toContain(NAME);
    expect(page).toContain(number);
    expect(page).not.toContain('نسخة');
    // The logo, the signature and the stamp, written in the page.
    expect(page.match(/src="data:image\/png;base64,/g)).toHaveLength(3);
    const file = await fileRaw(w, doctor.cookie, id);
    expect(file.statusCode).toBe(200);
    expect(file.headers).toMatchObject({
      'content-type': 'application/pdf',
      'cache-control': 'no-store',
      'content-disposition': `attachment; filename="prescription-${number}.pdf"`,
      'x-content-type-options': 'nosniff',
    });
    const row = await pdfRow(id);
    expect(row?.file).toMatchObject({
      purpose: 'document',
      mime: 'application/pdf',
      sha256: createHash('sha256').update(file.rawPayload).digest('hex'),
      createdBy: doctor.userId,
    });
    expect((await opened(id)).map((r) => (r.data as { part?: string }).part)).toEqual([
      undefined,
      'file',
    ]);
  });

  it('is made later when the service is down, without holding the doctor or the paper', async () => {
    service.down = true;
    const { id } = await paper();
    await copies.settled();
    expect((await printOf(w, doctor.cookie, id)).images.logo).toEqual(PNG);
    const { document } = await documentOf(w, doctor.cookie, id);
    expect(document.storedCopy).toBe('pending');
    const refusal = refused(await fileRaw(w, doctor.cookie, id));
    expect([refusal.status, refusal.code]).toEqual([409, 'copy_pending']);
    // Nothing was opened but the document itself.
    expect(await opened(id)).toHaveLength(1);
    await copies.settled();
    expect((await pdfRow(id))?.pdf).toMatchObject({ attempts: 1, fileId: null });
    service.down = false;
    // Not before its time, then by the clinic's next opening.
    await documentOf(w, doctor.cookie, id);
    await copies.settled();
    expect((await pdfRow(id))?.pdf.attempts).toBe(1);
    w.clock.advanceBy(waitAfter(1));
    await documentOf(w, doctor.cookie, id);
    await copies.settled();
    expect((await pdfRow(id))?.pdf).toMatchObject({ attempts: 2 });
    expect((await documentOf(w, doctor.cookie, id)).document.storedCopy).toBe('ready');
    expect((await fileRaw(w, doctor.cookie, id)).statusCode).toBe(200);
  });

  it('stays as it is, and so does the page, after the letterhead changes', async () => {
    const { id } = await paper();
    await copies.settled();
    const before = await documentOf(w, doctor.cookie, id);
    const file = await fileRaw(w, doctor.cookie, id);
    const settings = printSettingsBody(1);
    savedSettings(
      await saveSettings(w, w.owner, {
        ...settings,
        branding: { ...settings.branding, printedName: 'اسم آخر للعيادة' },
        layouts: {
          ...settings.layouts,
          prescription: { ...settings.layouts.prescription, paper: 'a4' },
        },
      }),
    );
    expect((await documentOf(w, doctor.cookie, id)).page).toEqual(before.page);
    expect((await fileRaw(w, doctor.cookie, id)).rawPayload).toEqual(file.rawPayload);
    // One run, one file: opening it again made no other.
    expect((await pdfRow(id))?.pdf.attempts).toBe(1);
  });

  it('is made by one process, and by another once the first is gone', async () => {
    const { app } = w.world.app;
    const nudged = vi.spyOn(copies, 'nudge');
    const second = new DocumentPdfs(
      app.get(TenantDb),
      app.get<Clock>(CLOCK),
      app.get(PdfRenderer),
      app.get(StoredFiles),
      app.get(DocumentPictures),
    );
    const { promise, resolve: release } = Promise.withResolvers<undefined>();
    service.held = promise;
    const sent = service.pages.length;
    const { id } = await paper();
    const scope = must(nudged.mock.lastCall)[0];
    nudged.mockRestore();
    await vi.waitFor(() => {
      expect(service.pages).toHaveLength(sent + 1);
    });
    // Taken by the first: the second passes over it.
    second.nudge(scope);
    await second.settled();
    expect(service.pages).toHaveLength(sent + 1);
    // Two minutes on, the first is taken for gone. Its late copy is then not kept beside the other.
    w.clock.advanceBy(121_000);
    second.nudge(scope);
    await vi.waitFor(() => {
      expect(service.pages).toHaveLength(sent + 2);
    });
    release(undefined);
    await Promise.all([copies.settled(), second.settled()]);
    await second.beforeApplicationShutdown();
    const kept = await pdfRow(id);
    expect(kept?.pdf.attempts).toBe(2);
    expect(await filesOfDocuments(w.clinic.clinicId)).toBe(await keptCopies(w.clinic.clinicId));
    expect((await fileRaw(w, doctor.cookie, id)).statusCode).toBe(200);
  });

  it('of a cancelled document is made now, with «ملغاة»; 503 while nothing can make it', async () => {
    const { id } = await paper();
    await copies.settled();
    await cancelRaw(w, doctor.cookie, id);
    const sent = service.pages.length;
    expect((await fileRaw(w, doctor.cookie, id)).statusCode).toBe(200);
    expect(service.pages).toHaveLength(sent + 1);
    expect(service.pages.at(-1)).toContain('ملغاة');
    service.down = true;
    expect((await fileRaw(w, doctor.cookie, id)).statusCode).toBe(503);
    service.down = false;
  });

  it('is opened from the chart, by who reads it', async () => {
    const { id } = await paper();
    await copies.settled();
    expect((await fileRaw(w, other.cookie, id)).statusCode).toBe(200);
    expect((await fileRaw(w, tab, id)).statusCode).toBe(403);
    await setMyPatientsOnly(w.world, w.clinic, true);
    expect((await fileRaw(w, other.cookie, id)).statusCode).toBe(404);
    await setMyPatientsOnly(w.world, w.clinic, false);
  });
});

describe('the pictures of a page (criteria 28, 30)', () => {
  it('are in the preview, the document and the print, and none of them for support', async () => {
    const { visitId } = await visitFor(w, doctor);
    const draft = await draftOf(w, doctor.cookie, visitId, [freeLine(SAID)]);
    const hand = previewed(await previewRaw(w, doctor.cookie, draft.id));
    expect(hand.images).toMatchObject({ signature: null, stamp: null });
    const image = previewed(await previewRaw(w, doctor.cookie, draft.id, { signing: 'image' }));
    expect(image.images).toMatchObject({ signature: PNG, stamp: PNG });
    const { id } = await paper();
    const shown = must((await documentOf(w, doctor.cookie, id)).images);
    const { images } = await printOf(w, doctor.cookie, id);
    for (const part of ['signature', 'stamp'] as const) {
      expect([shown[part], images[part]]).toEqual([PNG, PNG]);
      // On a screen: a third of the paper's dots, on white. Who reads need not have the right to print.
      const [small, full] = await Promise.all([dotsOf(shown[part]), dotsOf(images[part])]);
      expect(small.width).toBeLessThanOrEqual(240);
      expect(small.width).toBeLessThan(full.width);
      expect(small.isOpaque).toBe(true);
    }
    expect((await dotsOf(images.signature)).isOpaque).toBe(false);
    const seen = await documentOf(w, tab, id);
    expect(seen.images).toMatchObject({ signature: null, stamp: null });
  });

  it('a blank sheet has the logo and no signature', async () => {
    const branding = printSettingsBody(2);
    const logo = { fileId: (await sentLogo(w, w.owner)).fileId };
    savedSettings(
      await saveSettings(w, w.owner, {
        ...branding,
        branding: { ...branding.branding, logo },
      }),
    );
    const sheet = blankSheet(await blankRaw(w, doctor.cookie, doctor.membershipId));
    expect(sheet.logo).toEqual(PNG);
    expect(JSON.stringify(sheet)).not.toContain('signature');
  });
});

// Last: it stops the store.
describe('while the files are away', () => {
  it('a document is issued and read without pictures; a paper that needs them is refused', async () => {
    await garage.stop();
    const signed = await paper();
    expect((await documentOf(w, doctor.cookie, signed.id)).images).toBeNull();
    expect((await printRaw(w, doctor.cookie, signed.id)).statusCode).toBe(503);
    // Nothing came out, so nothing says it did.
    expect((await documentOf(w, doctor.cookie, signed.id)).document.printed).toBeNull();
    await copies.settled();
    expect((await pdfRow(signed.id))?.pdf.fileId).toBeNull();
    // Nothing of the page reached the logs, nor what the service answered.
    const logs = w.world.app.logs.text();
    const leaked = [SAID, NAME, 'the page was', 'base64'].filter((secret) => logs.includes(secret));
    expect(leaked).toEqual([]);
    expect(logs.includes('no copy made')).toBe(true);
  });
});
