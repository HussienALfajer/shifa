// Isolation cases of the B-02-09 tables: a clinic's own texts of consents, a consent with the
// treatments it names, and how the consent of a work stood when it was done. The same ids in both
// clinics: unique within a clinic only. Every value is invented.
import { desc, eq, inArray } from 'drizzle-orm';
import {
  attachment,
  consentText,
  dentalConsent,
  dentalConsentItem,
  dentalDone,
  dentalDoneConsent,
  storedFile,
  type Tx,
} from '../../../src/index.ts';
import { fixtureId } from '../../../test-harness/index.ts';
import { defineIsolationCase, type PrepareContext } from '../define.ts';
import { DONE, doneRow, prepareWork } from './dental-charges.ts';
import { TREATMENT } from './dental-plans.ts';
import { FILE, fileRow } from './files.ts';
import { parentsOf } from './parents.ts';
import { chartId } from './patients.ts';
import { documentRow } from './prescriptions.ts';

const ACTOR = fixtureId('isolation consent author');
export const CONSENT = fixtureId('isolation consent');
export const CONSENT_TEXT = fixtureId('isolation consent text');
export const CONSENT_PAPER = fixtureId('isolation consent paper');
export const CONSENT_SIGNATURE = fixtureId('isolation consent signature');
export const CONSENT_PHOTO = fixtureId('isolation consent photo');
const AT = new Date('2026-12-30T08:00:00Z');
const PARTS = { what: 'أ', benefits: 'ب', risks: 'ج', alternatives: 'د', without: 'ه' };

export const consentTextRow = (tenantId: string) => ({
  tenantId,
  id: CONSENT_TEXT,
  kind: 'extraction' as const,
  seq: 1,
  version: 1,
  title: 'موافقة تجريبية',
  parts: PARTS,
  statement: 'أوافق على العلاج التجريبي.',
  createdBy: ACTOR,
  createdAt: AT,
});
export const consentRow = (tenantId: string) => ({
  tenantId,
  id: CONSENT,
  patientId: chartId(0),
  branchId: parentsOf(tenantId).branch,
  dentistMemberId: parentsOf(tenantId).membership,
  kind: 'extraction' as const,
  words: {
    source: 'clinic',
    version: '1',
    title: 'موافقة تجريبية',
    parts: PARTS,
    statement: 'أوافق.',
  },
  textId: CONSENT_TEXT,
  createdBy: ACTOR,
});
export const consentItemRow = (tenantId: string) => ({
  tenantId,
  consentId: CONSENT,
  position: 0,
  planItemId: TREATMENT,
  recordIds: [],
  name: 'قلع تجريبي',
  teeth: [18],
  kind: 'extraction' as const,
});
export const signatureRow = (tenantId: string) => ({
  ...fileRow(tenantId),
  id: CONSENT_SIGNATURE,
  purpose: 'consent_signature' as const,
  mime: 'image/png' as const,
  pages: null,
  width: 600,
  height: 180,
  thumbnail: true,
});
export const consentPaperRow = (tenantId: string) => ({
  ...documentRow(tenantId),
  id: CONSENT_PAPER,
  visitId: null,
  kind: 'dental_consent' as const,
});
export const photoRow = (tenantId: string) => ({
  tenantId,
  id: CONSENT_PHOTO,
  patientId: chartId(0),
  fileId: FILE,
  type: 'other' as const,
  paperDate: '2026-12-30',
  afterSigning: false,
  uploaderMemberId: parentsOf(tenantId).membership,
  uploadedAt: AT,
  updatedAt: AT,
  updatedBy: ACTOR,
});

const each = async (ctx: PrepareContext, write: (tx: Tx, tenantId: string) => Promise<void>) => {
  for (const tenantId of ctx.tenants) await ctx.inTenant(tenantId, (tx) => write(tx, tenantId));
};
/** An accepted treatment, a text, and the files a consent is signed with. */
export async function prepareConsent(ctx: PrepareContext): Promise<void> {
  await prepareWork(ctx);
  await each(ctx, async (tx, tenantId) => {
    await tx.insert(consentText).values(consentTextRow(tenantId));
    await tx.insert(storedFile).values(signatureRow(tenantId));
    await tx.insert(attachment).values(photoRow(tenantId));
  });
}
async function prepareNamed(ctx: PrepareContext): Promise<void> {
  await prepareConsent(ctx);
  await each(ctx, async (tx, tenantId) => {
    await tx.insert(dentalConsent).values(consentRow(tenantId));
    await tx.insert(dentalDone).values(doneRow(tenantId));
  });
}

export const consentTextCase = defineIsolationCase({
  table: 'consent_text',
  prepare: prepareWork,
  seed: async (tx, tenantId) => {
    await tx.insert(consentText).values(consentTextRow(tenantId));
  },
  paths: {
    'the texts of a kind, newest first': (tx) =>
      tx
        .select()
        .from(consentText)
        .where(eq(consentText.kind, 'extraction'))
        .orderBy(desc(consentText.seq)),
  },
});

export const dentalConsentCase = defineIsolationCase({
  table: 'dental_consent',
  prepare: prepareConsent,
  withoutPrivilege: ['update', 'delete'],
  seed: async (tx, tenantId) => {
    await tx.insert(dentalConsent).values(consentRow(tenantId));
  },
  paths: {
    'a chart’s consents': (tx) =>
      tx
        .select()
        .from(dentalConsent)
        .where(eq(dentalConsent.patientId, chartId(0)))
        .orderBy(desc(dentalConsent.createdAt)),
    'a consent by id': (tx) => tx.select().from(dentalConsent).where(eq(dentalConsent.id, CONSENT)),
  },
});

export const dentalConsentItemCase = defineIsolationCase({
  table: 'dental_consent_item',
  prepare: prepareNamed,
  seed: async (tx, tenantId) => {
    await tx.insert(dentalConsentItem).values(consentItemRow(tenantId));
  },
  paths: {
    'what some consents name': (tx) =>
      tx
        .select()
        .from(dentalConsentItem)
        .where(inArray(dentalConsentItem.consentId, [CONSENT])),
  },
});

export const dentalDoneConsentCase = defineIsolationCase({
  table: 'dental_done_consent',
  prepare: prepareNamed,
  seed: async (tx, tenantId) => {
    await tx.insert(dentalDoneConsent).values({
      ...{ tenantId, doneId: DONE, commandId: fixtureId('isolation consent command') },
      ...{ kind: 'extraction' as const, word: 'none' as const, wentOn: true },
      ...{ createdBy: ACTOR, createdAt: AT },
    });
  },
  paths: {
    'how the consent of some works stood': (tx) =>
      tx
        .select()
        .from(dentalDoneConsent)
        .where(inArray(dentalDoneConsent.doneId, [DONE])),
  },
});
