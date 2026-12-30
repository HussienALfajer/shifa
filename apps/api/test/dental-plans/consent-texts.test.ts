// Spec B-02c criteria 1 to 4 (slice B-02-09): Shifa's texts reach clinics only when a dentist and a lawyer
// reviewed the same version, the reviewed one stays while a newer one waits, and the clinic's own
// comes before them.
import { CONSENT_TEXTS_2026_1, type ConsentTextList } from '@shifa/clinical-templates';
import { ClinicalListItems, ClinicalListVersion, ClinicalListVersions } from '@shifa/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PUBLISHED_CONTENT } from '../../src/modules/clinical-lists/index.ts';
import { okBody } from '../clinical/drugs-support.ts';
import { DAMASCUS_DAY, get, post } from '../queue/support.ts';
import {
  archiveTextRaw,
  consentNow,
  pulling,
  saveTextRaw,
  started,
  startRaw,
  TEXT,
  textsOf,
} from './consent-support.ts';
import {
  type Body,
  figures,
  mouthWith,
  type PlanWorld,
  planned,
  planWorld,
  refusal,
} from './support.ts';

const NEXT: ConsentTextList = {
  version: '2027.1',
  items: CONSENT_TEXTS_2026_1.items.map((i) =>
    i.kind === 'extraction' ? { ...i, title: 'موافقة على القلع، بعد مراجعة' } : i,
  ),
};
let w: PlanWorld;
let me: string;
beforeAll(async () => {
  w = await planWorld(2030_09_05, {
    clinicalContent: { ...PUBLISHED_CONTENT, consentTexts: [CONSENT_TEXTS_2026_1, NEXT] },
  });
  me = w.dentist.cookie;
}, 180_000);
afterAll(async () => {
  await w.world.app.app.close();
});

const BASE = '/platform/clinical-lists/consent_texts';
const reviewRaw = (version: string, body: Body) =>
  post(
    w.world.app,
    `${BASE}/versions/${version}/review`,
    { reviewerName: 'مراجع تجريبي', reviewedOn: DAMASCUS_DAY, note: 'مراجعة كاملة', ...body },
    w.world.admin.cookie,
  );
const reviewed = async (version: string, profession: string) =>
  ClinicalListVersion.parse(okBody(await reviewRaw(version, { profession })));
const versions = async () => {
  const res = await get(w.world.app, `${BASE}/versions`, w.world.admin.cookie);
  const all = ClinicalListVersions.parse(okBody(res)).versions;
  return all.map((v) => [v.version, v.state, v.reviews.map((r) => r.profession)] as const);
};
/** The version of Shifa's texts the clinic is offered for an extraction; null: none. */
const offered = async () => {
  const { kinds } = await textsOf(w, me);
  return kinds.find((k) => k.kind === 'extraction')?.shifa?.version ?? null;
};
const toPull = async () => {
  const pull = planned('extracted', 48);
  return { patientId: await mouthWith(w, [pull]), asked: { recordIds: [pull.recordId] } };
};

describe('Shifa’s own texts', () => {
  it('are hidden without a review and with one, and offered once both professions reviewed it', async () => {
    expect(await offered()).toBeNull();
    const { patientId, asked } = await toPull();
    const none = await startRaw(w, me, patientId, asked);
    expect(refusal(none)).toEqual([409, 'no_text']);
    expect(JSON.stringify(figures(none))).not.toMatch(/2026\.1/);

    expect(refusal(await reviewRaw('2026.1', {}))).toEqual([
      ...[400, 'validation_failed', 'reviewer_role_required'],
    ]);
    const first = await reviewed('2026.1', 'dentist');
    expect(first).toMatchObject({ state: 'pending_review', review: null, enabled: null });
    expect(await offered()).toBeNull();
    expect(refusal(await reviewRaw('2026.1', { profession: 'dentist' }))).toEqual([
      ...[409, 'reviewed_by_this_profession'],
    ]);
    const enable = (version: string) =>
      post(
        w.world.app,
        `${BASE}/versions/${version}/enable`,
        { reason: 'اعتماد النصوص' },
        w.world.admin.cookie,
      );
    expect(refusal(await enable('2026.1'))).toEqual([409, 'not_reviewed']);

    expect(await reviewed('2026.1', 'lawyer')).toMatchObject({ state: 'live' });
    expect(await offered()).toBe('2026.1');
    const consent = await started(w, me, patientId, asked);
    const shifa = CONSENT_TEXTS_2026_1.items.find((i) => i.kind === 'extraction');
    expect(consent.text).toMatchObject({
      ...{ source: 'shifa', version: '2026.1', title: shifa?.title, parts: shifa?.parts },
    });
  });

  it('keep the reviewed version while a newer one waits for both of its reviews', async () => {
    const { consent } = await pulling(w);
    expect(await versions()).toEqual([
      ['2027.1', 'pending_review', []],
      ['2026.1', 'live', ['dentist', 'lawyer']],
    ]);
    // A review of the one version is none of the other.
    await reviewed('2027.1', 'lawyer');
    expect(await offered()).toBe('2026.1');
    expect(
      (await started(w, me, consent.patientId, await again(consent.patientId))).text,
    ).toMatchObject({ version: '2026.1' });
    await reviewed('2027.1', 'dentist');
    expect(await offered()).toBe('2027.1');
    expect((await versions()).map(([, state]) => state)).toEqual(['live', 'previous']);
    // What was started keeps its text.
    expect((await consentNow(w, me, consent.id)).text?.version).toBe('2026.1');
  });

  it('are read whole by the reviewers', async () => {
    const res = await get(w.world.app, `${BASE}/versions/2026.1/items`, w.world.admin.cookie);
    const { items } = ClinicalListItems.parse(okBody(res));
    expect(items.map((i) => [i.code, i.nameAr, i.consent?.statement])).toEqual(
      CONSENT_TEXTS_2026_1.items.map((i) => [i.kind, i.title, i.statement]),
    );
  });

  it('come after the clinic’s own, and again once that is archived', async () => {
    await saveTextRaw(w, w.owner, 'extraction', 0);
    const { consent } = await pulling(w);
    expect(consent.text).toEqual({ source: 'clinic', version: '1', ...TEXT });
    expect((await archiveTextRaw(w, me, 'extraction', 1)).statusCode).toBe(200);
    expect((await pulling(w)).consent.text).toMatchObject({ source: 'shifa', version: '2027.1' });
  });

  it('are offered no more once the super admin took them away', async () => {
    const reason = 'خطأ في النص يجب إصلاحه';
    const hide = await post(w.world.app, `${BASE}/hide`, { reason }, w.world.admin.cookie);
    expect(hide.statusCode).toBe(200);
    expect(await offered()).toBeNull();
    const { patientId, asked } = await toPull();
    expect(refusal(await startRaw(w, me, patientId, asked))).toEqual([409, 'no_text']);
  });
});

async function again(patientId: string) {
  const pull = planned('extracted', 38);
  await mouthWith(w, [pull], patientId);
  return { recordIds: [pull.recordId] };
}
