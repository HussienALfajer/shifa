// Slice B-02-10, admin web's texts of the consents (spec B-02c criterion 2; design/screens/dental-plans/
// admin-texts, admin-review): a version waits for a dentist and a lawyer, each review names its own, and
// the second one opens it for the clinics.
import type { Schemas } from '@shifa/api-client-ts';
import { ReviewClinicalListRequest } from '@shifa/contracts';
import { afterEach, describe, expect, it } from 'vitest';
import { must } from './a03-support.ts';
import { DIMA, SAMER } from './a05-board-support.ts';
import { buttonNamed, dialog, hasButton, one, toasts } from './a05d-support.ts';
import { adminApi, openAdmin } from './admin-support.ts';
import { wordsOf } from './b02-consents-server.ts';
import { asks } from './b02-consents-support.ts';
import { click, field, flush, type Rendered, type } from './render.tsx';
import { errorAnswer, json } from './support.ts';

type Version = Schemas['ClinicalListVersion'];
type Review = Version['reviews'][number];

let page: Rendered | undefined;
afterEach(async () => {
  await page?.unmount();
  page = undefined;
});

const LIST = '/api/platform/clinical-lists';
const KEYS = [
  ...(['diagnoses', 'allergens', 'phrases', 'vital_ranges', 'drugs', 'rx_templates'] as const),
  ...(['report_wording', 'dental_diagnoses', 'consent_texts'] as const),
];
const DENTIST: Review = {
  ...{ reviewerName: DIMA.name, reviewerRole: null, profession: 'dentist' },
  ...{ reviewedOn: '2026-12-18', note: 'النصوص الستة كما هي.' },
};
/** The list as the server keeps it: the second review opens it. */
async function open(reviews: Review[] = [], hidden = false) {
  const api = adminApi();
  const state = { reviews };
  const isLive = () => state.reviews.length === 2 && !hidden;
  const version = (): Version => ({
    ...{ version: '2026.1', count: 6, source: 'shifa_names', codeSystem: null, enabled: null },
    state: isLive() ? 'live' : state.reviews.length === 2 ? 'reviewed' : 'pending_review',
    review: state.reviews.length === 2 ? (state.reviews.at(-1) ?? null) : null,
    reviews: state.reviews,
  });
  const list = () => ({
    ...{ key: 'consent_texts' as const, live: isLive() ? '2026.1' : null, hidden },
  });
  api.answers[LIST] = () =>
    json(200, {
      lists: KEYS.map((key) =>
        key === 'consent_texts' ? list() : { key, live: null, hidden: false },
      ),
    });
  for (const key of KEYS)
    api.answers[`${LIST}/${key}/versions`] = () =>
      json(
        200,
        key === 'consent_texts'
          ? { list: list(), versions: [version()] }
          : { list: { key, live: null, hidden: false }, versions: [] },
      );
  const path = `${LIST}/consent_texts/versions/2026.1`;
  api.answers[`${path}/review`] = (body) => {
    const sent = ReviewClinicalListRequest.parse(body);
    if (state.reviews.some((r) => r.profession === sent.profession))
      return errorAnswer(409, 'reviewed_by_this_profession');
    const { reviewerName, reviewedOn, note = null, profession = null } = sent;
    const own = { reviewerName, reviewedOn, note, profession, reviewerRole: null };
    state.reviews = [...state.reviews, own];
    return json(200, version());
  };
  const { title, parts, statement } = wordsOf('extraction');
  const none = { nameEn: null, lateral: null, low: null, high: null };
  api.answers[`${path}/items`] = () =>
    json(200, {
      items: [{ code: 'extraction', nameAr: title, ...none, consent: { parts, statement } }],
      next: null,
    });
  page = await openAdmin(api, '/clinical-lists');
  await flush(100);
  const tab = [...document.querySelectorAll('[role="tab"]')].find((t) =>
    t.textContent.startsWith('نصوص الموافقات'),
  );
  await click(must(tab, 'the tab of the consents'));
  await flush(80);
  return { api, state, path };
}
const row = () => one('[data-testid="version-2026.1"]').textContent;
const press = async (name: string, root: ParentNode = document) => {
  await click(buttonNamed(root, name));
  await flush(80);
};

/** Who reviewed it, on the first of December. */
async function reviewedBy(name: string): Promise<void> {
  await type(field(dialog(), 'المراجِع'), name);
  const parts = [...dialog().querySelectorAll<HTMLInputElement>('[role="group"] input')];
  for (const [at, value] of ['01', '12', '2026'].entries())
    await type(must(parts[at], `date part ${String(at)}`), value);
}

describe('the texts of the consents', () => {
  it('wait for two reviews, each named', async () => {
    await open([DENTIST]);
    expect(row()).toContain('6 نصوص');
    expect(row()).toContain(`طبيب أسنان: ${DIMA.name}، 18/12/2026`);
    expect(row()).toContain('محامٍ سوري: لم يراجعها بعد');
    expect(row()).toContain('النصوص الستة كما هي.');
    expect(hasButton(document, 'سجّل مراجعة طبيب أسنان للنسخة 2026.1')).toBe(false);
    expect(hasButton(document, 'سجّل مراجعة محامٍ للنسخة 2026.1')).toBe(true);
    expect(hasButton(document, 'فعّل النسخة 2026.1 للعيادات')).toBe(false);
  });

  it('the first review keeps them hidden, and says so', async () => {
    const { api, path } = await open();
    await press('سجّل مراجعة طبيب أسنان للنسخة 2026.1');
    expect(asks()).toContain('مراجعة طبيب أسنان لنصوص الموافقات، نسخة 2026.1');
    expect(asks()).not.toContain('تُفتح النصوص للعيادات فورًا');
    await reviewedBy(DIMA.name);
    await press('احفظ المراجعة', dialog());
    expect(api.bodies[`${path}/review`]).toMatchObject([
      { reviewerName: DIMA.name, profession: 'dentist' },
    ]);
    expect(toasts()).toContain('حتى المراجعة الثانية');
    expect(row()).toContain('محامٍ سوري: لم يراجعها بعد');
  });

  it('the second opens them at once, and the dialog said it would', async () => {
    const { api, path } = await open([DENTIST]);
    await press('سجّل مراجعة محامٍ للنسخة 2026.1');
    expect(asks()).toContain('هذه المراجعة الثانية: تُفتح النصوص للعيادات فورًا.');
    await reviewedBy(SAMER.name);
    await press('احفظ المراجعة', dialog());
    expect(api.bodies[`${path}/review`]).toMatchObject([{ profession: 'lawyer' }]);
    expect(toasts()).toContain('فُتحت النصوص للعيادات.');
    expect(one('[data-testid="list-state"]').textContent).toContain('مفعّلة: 2026.1');
  });

  it('hidden before, they wait to be enabled with a reason', async () => {
    await open([DENTIST], true);
    await press('سجّل مراجعة محامٍ للنسخة 2026.1');
    expect(asks()).not.toContain('تُفتح النصوص للعيادات فورًا');
  });

  it('another admin recorded that one first: it is said, and the list read again', async () => {
    const { state } = await open();
    await press('سجّل مراجعة طبيب أسنان للنسخة 2026.1');
    await reviewedBy(SAMER.name);
    state.reviews = [DENTIST];
    await press('احفظ المراجعة', dialog());
    expect(toasts() + document.body.textContent).toContain('سُجّلت مراجعة هذه النسخة قبلك.');
    expect(row()).toContain(DIMA.name);
  });

  it('are read whole, part by part, before anybody reviews them', async () => {
    await open();
    await press('تصفّح النسخة 2026.1');
    const shown = one('[data-testid="browse"]').textContent;
    for (const words of ['ما الذي سنفعله: ما سنفعله extraction', 'تورم', 'إقرار extraction'])
      expect(shown).toContain(words);
  });
});
