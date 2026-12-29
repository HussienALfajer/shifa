// Slice B-01-07, what the patient sees of the teeth (spec B-01b criteria 11, 12, 18;
// design/screens/dental-chart/send-*, clinic-*): nothing goes before its preview, what became of it, what
// changed since, sending again, and taking it back.
import type { Schemas } from '@shifa/api-client-ts';
import { afterEach, describe, expect, it, vi } from 'vitest';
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
  a07Api,
  a07Session,
  callsTo,
  signedVisit,
  VISIT_API,
  VISIT_PAGE,
  visit,
} from './a07-visit-support.ts';
import { release, visitRelease } from './a11b-clinic-support.ts';
import { COPY } from './b01-copy.ts';
import { recorded, withTeeth } from './b01-teeth-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

afterEach(async () => {
  await closePage();
  vi.unstubAllGlobals();
});

type Teeth = Schemas['ReleasedTeeth'];
const RELEASE_API = `${VISIT_API}/release`;
const TEETH = `${RELEASE_API}/teeth`;
const VERSIONS = [{ tooth: 46, version: 2 }];
const shown = (extra = {}) =>
  release({
    state: 'shown',
    how: 'by_doctor',
    at: '2026-12-16T09:20:00.000Z',
    version: 1,
    allowed: ['edit', 'hide'],
    ...extra,
  });

async function open(teeth: Teeth | null, account: 'linked' | 'none' = 'linked') {
  const api = withTeeth(
    a07Api('doctor', { ...signedVisit({ own: true }), teeth: 'record' }),
    recorded(),
  );
  const base = a07Session('doctor');
  api.session = { ...base, permissions: [...base.permissions, 'clinical.release'] };
  api.answers[RELEASE_API] = () => json(200, visitRelease({ teeth, account }));
  api.answers[`${TEETH}/preview`] = () => json(200, { copy: COPY, versions: VERSIONS });
  await openPage(api, VISIT_PAGE);
  await flush(120);
  return api;
}
const card = () => one('[data-testid="release-teeth"]');
const bar = () => one('[data-testid="visit-bar"]');

describe('sending', () => {
  it('shows it first as the patient gets it, tooth by tooth, then sends that very copy', async () => {
    const api = await open({ release: release(), changes: [] });
    api.answers[TEETH] = () => json(200, shown());
    expect(card().textContent).toContain('لم يُرسل');
    await click(buttonNamed(bar(), 'أرسل المخطط إلى المريض'));
    await flush(40);
    const phone = one('[data-testid="patient-mouth"]');
    expect(phone.textContent).toContain('مخطط أسناني');
    expect(phone.textContent).toContain('يحتاج متابعة أو علاجًا');
    expect(phone.textContent).toContain('إزالة القلح والتلميع');
    // In the list; a press on the picture is seen in the journey and in packages/mouth.
    const row = one('[data-testid="patient-mouth"] button[aria-expanded]');
    expect(row.textContent).toContain('ضرس تحت، يمينك');
    await click(row);
    expect(one('[data-testid="patient-mouth"] [aria-live]').textContent).toContain('نضع له تاجًا');
    expect(callsTo(api, `PUT ${TEETH}`)).toBe(0);
    await click(buttonNamed(dialog(), 'أرسله إلى المريض'));
    await flush(40);
    noDialog();
    expect(api.bodies[TEETH]?.[0]).toMatchObject({ expectVersion: 0, versions: VERSIONS });
    expect(card().textContent).toContain('ظاهر للمريض');
    expect(card().textContent).toContain('لم يُفتح بعد');
    expect(bar().textContent).toContain('أُرسل المخطط إلى المريض');
    expect(hasButton(bar(), 'أرسل المخطط إلى المريض')).toBe(false);
  });

  it('is kept for a patient without an account', async () => {
    await open({ release: release(), changes: [] }, 'none');
    await click(buttonNamed(card(), 'أرسل المخطط إلى المريض'));
    await flush(40);
    expect(dialog().textContent).toContain('لم تربط المريضة حسابًا بعد');
    expect(hasButton(dialog(), 'احفظه للمريض')).toBe(true);
  });

  it('prepares again what changed under the preview, and sends nothing meanwhile', async () => {
    const api = await open({ release: release(), changes: [] });
    api.answers[TEETH] = () => errorAnswer(409, 'stale');
    await click(buttonNamed(card(), 'أرسل المخطط إلى المريض'));
    await flush(40);
    await click(buttonNamed(dialog(), 'أرسله إلى المريض'));
    await flush(60);
    expect(one('[data-testid="send-problem"]').textContent).toContain('تغيّر الفم');
    expect(callsTo(api, `POST ${TEETH}/preview`)).toBe(2);
    expect(card().textContent).toContain('لم يُرسل');
  });

  it('waits for the choice between two merged records', async () => {
    const api = await open({ release: release(), changes: [] });
    api.answers[`${TEETH}/preview`] = () => errorAnswer(409, 'teeth_unsettled');
    await click(buttonNamed(card(), 'أرسل المخطط إلى المريض'));
    await flush(40);
    expect(one('[data-testid="send-problem"]').textContent).toContain('المدمجين');
    expect(buttonNamed(dialog(), 'أرسله إلى المريض').disabled).toBe(true);
  });
});

describe('after it was sent', () => {
  const changes: Teeth['changes'] = [
    { tooth: 23, beside: false, area: null, item: 'caries', planned: false, how: 'wrong' },
  ];
  it('says what changed, and offers to send again or to take it back', async () => {
    const api = await open({ release: shown({ openedAt: '2026-12-16T16:20:00.000Z' }), changes });
    expect(card().textContent).toContain('فُتح');
    expect(one('[data-testid="teeth-changes"]').textContent).toContain('نخر (السن 23)');
    expect(bar().textContent).toContain('عند المريض النسخة القديمة');
    expect(hasButton(bar(), 'أرسل المخطط من جديد')).toBe(true);
    api.answers[`${TEETH}/withdraw`] = () =>
      json(200, shown({ state: 'withdrawn', version: 2, allowed: ['show'] }));
    await click(buttonNamed(card(), 'اسحبه'));
    expect(dialog().textContent).toContain('فتحته المريضة');
    await click(buttonNamed(dialog(), 'اسحبه'));
    await flush(40);
    expect(api.bodies[`${TEETH}/withdraw`]?.[0]).toMatchObject({ expectVersion: 1 });
    expect(card().textContent).toContain('مسحوب');
    expect(hasButton(card(), 'أرسله من جديد')).toBe(true);
  });

  it('is only read by another member', async () => {
    await open({ release: shown({ allowed: [] }), changes });
    expect(card().textContent).toContain('طبيب الزيارة وحده');
    expect(hasButton(card(), 'اسحبه')).toBe(false);
    expect(hasButton(bar(), 'أرسل المخطط من جديد')).toBe(false);
  });
});

describe('before the visit is signed', () => {
  it('says that nothing goes by itself', async () => {
    const api = withTeeth(a07Api('doctor', visit({ teeth: 'record' })), recorded());
    await openPage(api, VISIT_PAGE);
    await flush(80);
    expect(card().textContent).toContain('بعد توقيع الزيارة');
    expect(callsTo(api, `GET ${RELEASE_API}`)).toBe(0);
  });
});
