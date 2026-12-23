// Slice A-07-12, «بانتظار التوقيع» (drawing `A07Unsigned`; spec A-07 criteria 21, 42; gaps 8, 13, 14):
// the tabs over «دوري» with the count, a doctor's lists, the quick review and signing from it,
// one that changed meanwhile, the empty ones deleted, new addenda, and the owner's counts.
import type { Schemas } from '@shifa/api-client-ts';
import {
  DeleteEmptyVisitsRequest,
  SignVisitRequest,
  UnsignedByDoctor,
  UnsignedVisits,
} from '@shifa/contracts';
import { afterEach, describe, expect, it } from 'vitest';
import { must } from './a03-support.ts';
import { AID, BRANCH } from './a04-support.ts';
import { DIMA, FIRST, SAMER, SECOND } from './a05-board-support.ts';
import {
  a05dApi,
  a05dSession,
  bodiesOf,
  buttonNamed,
  closePage,
  hasButton,
  MINE_PAGE,
  mine,
  noDialog,
  one,
  openPage,
  toasts,
} from './a05d-support.ts';
import {
  a07Api,
  callsTo,
  section,
  signedVisit,
  VISIT_API,
  VISIT_ID,
  visit,
} from './a07-visit-support.ts';
import { setOf } from './a07-vitals-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

afterEach(closePage);

const PAGE = '/visits/unsigned';
const API = '/api/clinical/visits/unsigned';
const BY_DOCTOR = `${API}/by-doctor`;
const DELETE = '/clinical/visits/delete-empty';
const SIGN_API = `${VISIT_API}/sign`;
const SECOND_ID = AID(701);
const SECOND_API = `/api/clinical/visits/${SECOND_ID}`;
type Item = Schemas['UnsignedVisit'];
type Lists = Schemas['UnsignedVisits'];

const chart = (e: typeof FIRST) => ({
  id: e.patient.id,
  displayName: e.patient.displayName,
  fileNumber: e.patient.fileNumber,
});
const draft = (visitId: string, extra: Partial<Item> = {}): Item => ({
  visitId,
  patient: { ...chart(FIRST), displayName: visit().patient.displayName },
  branchId: BRANCH,
  startedAt: '2026-12-01T07:40:00.000Z',
  visitType: 'مراجعة',
  ageHours: 34,
  ready: true,
  ...extra,
});
const OTHER = draft(SECOND_ID, { patient: chart(SECOND), ageHours: 480, ready: false });
const TODAYS = draft(AID(702), { patient: chart(SECOND), ageHours: 4 });
const EMPTY = draft(AID(703), { ready: false });
const lists = (extra: Partial<Lists> = {}): Lists => ({
  afterHours: 24,
  overdue: [draft(VISIT_ID), OTHER],
  today: [TODAYS],
  empty: [EMPTY],
  newAddenda: [],
  ...extra,
});
const ADDENDUM_NOTICE: Schemas['AddendumNotice'] = {
  addendumId: AID(704),
  visitId: AID(705),
  patient: chart(FIRST),
  authorName: DIMA.name,
  reason: 'correction',
  at: '2026-12-02T15:20:00.000Z',
};

async function openList(answer = lists()): Promise<FakeApi> {
  const api = a07Api();
  api.answers[API] = () => json(200, answer);
  api.answers[SECOND_API] = () =>
    json(200, visit({ id: SECOND_ID, sections: [section('chief_complaint')] }));
  api.answers[SIGN_API] = () => json(200, signedVisit());
  await openPage(api, PAGE);
  return api;
}
const press = async (name: string, root: ParentNode = document) => {
  await click(buttonNamed(root, name));
  await flush(100);
};
const review = () => one('[data-testid="review"]');
const NAME = visit().patient.displayName;

describe('the tabs of «دوري»', () => {
  it('count what waits past the clinic’s hours, and new addenda', async () => {
    const api = a07Api();
    api.answers['/api/queue/mine'] = () =>
      json(200, mine({ unsignedCount: 3, newAddendaCount: 1 }));
    await openPage(api, MINE_PAGE);
    const tabs = one('[data-testid="mine-tabs"]');
    expect(tabs.querySelector('[aria-current="page"]')?.textContent).toBe('الدور الآن');
    expect(must(tabs.querySelector(`a[href="${PAGE}"]`), 'link').textContent).toContain('3');
    expect(tabs.textContent).toContain('ملحق جديد');
  });

  it('are not there for a doctor who writes no notes', async () => {
    await openPage(a05dApi('doctor'), MINE_PAGE);
    expect(document.querySelector('[data-testid="mine-tabs"]')).toBeNull();
  });
});

describe('one’s own list', () => {
  it('the fixtures parse with the contracts', () => {
    const all = lists({ newAddenda: [ADDENDUM_NOTICE] });
    expect(UnsignedVisits.safeParse(all).success).toBe(true);
  });

  it('shows the late, the recent and the empty, each with its age and what it lacks', async () => {
    await openList();
    const late = one('[data-testid="unsigned-overdue"]').textContent;
    expect(late).toContain('أقدم من 24 ساعة · 2');
    expect(late).toContain('منذ يوم و10 س');
    expect(late).toContain('جاهزة للتوقيع');
    expect(late).toContain('منذ 20 يومًا');
    expect(late).toContain('تنقصها الشكوى أو التشخيص');
    expect(one('[data-testid="unsigned-today"]').textContent).toContain('منذ 4 س');
    expect(one('[data-testid="unsigned-empty"]').textContent).toContain('فارغة · 1');
  });

  it('says when nothing waits', async () => {
    await openList(lists({ overdue: [], today: [], empty: [] }));
    expect(document.body.textContent).toContain('لا شيء ينتظر توقيعك');
  });

  it('says when it did not load, and tries again', async () => {
    const api = a07Api();
    api.answers[API] = () => errorAnswer(500, 'internal_error');
    await openPage(api, PAGE);
    expect(document.body.textContent).toContain('تعذّر تحميل القائمة');
    api.answers[API] = () => json(200, lists());
    await press('إعادة المحاولة');
    expect(one('[data-testid="unsigned-overdue"]')).toBeDefined();
  });

  it('names the addenda others wrote on one’s visits', async () => {
    await openList(lists({ newAddenda: [ADDENDUM_NOTICE] }));
    const card = one('[data-testid="unsigned-addenda"]').textContent;
    expect(card).toContain(`${DIMA.name} · تصحيح · 02/12/2026 18:20`);
  });

  it('deletes the empty ones at once, and says what was kept', async () => {
    const api = await openList();
    api.answers[`/api${DELETE}`] = () => json(200, { deleted: 1 });
    await press('احذف الفارغة');
    const [body] = bodiesOf(api, DELETE);
    expect(DeleteEmptyVisitsRequest.safeParse(body).success).toBe(true);
    expect(body).toEqual({ visitIds: [EMPTY.visitId] });
    expect(toasts()).toContain('حُذفت زيارة فارغة');
    expect(callsTo(api, `GET ${API}`)).toBe(2);
    api.answers[`/api${DELETE}`] = () => errorAnswer(409, 'not_empty');
    await press('احذف الفارغة');
    expect(toasts()).toContain('كُتب في بعضها شيء');
  });
});

describe('the quick review', () => {
  it('shows the whole visit, reads it once, and signs exactly that version', async () => {
    const api = await openList();
    // Signing locks both sets, so both are read before it.
    const early = setOf({ id: AID(707), values: { ...setOf().values, pulse: '199' } });
    api.answers[VISIT_API] = () => json(200, visit({ vitals: [setOf(), early] }));
    await press(`راجع ووقّع زيارة ${NAME}`);
    const shown = review().textContent;
    expect(shown).toContain('ألم في الحلق وحرارة منذ يومين.');
    expect(shown).toContain('بنسلين');
    expect(shown).toContain('130/85 mmHg');
    expect(shown).toContain('199');
    expect(shown).toContain('الانقباضي مرتفع ↑');
    expect(shown).toContain('الحرارة مرتفع ↑');
    expect(shown).toContain('تُقفل الملاحظة');
    expect(callsTo(api, `GET ${VISIT_API}`)).toBe(1);
    api.answers[API] = () => json(200, lists({ overdue: [OTHER] }));
    await press('توقيع', review());
    const [body] = bodiesOf(api, `/clinical/visits/${VISIT_ID}/sign`);
    expect(SignVisitRequest.safeParse(body).success).toBe(true);
    expect(body).toEqual({ expectVersion: 3, expectServices: 'services-1' });
    expect(toasts()).toContain(`وُقّعت زيارة ${NAME}`);
    expect(toasts()).toContain('تبقى زيارة واحدة بانتظار توقيعك.');
    expect(one('[data-testid="unsigned-overdue"]').textContent).toContain('· 1');
  });

  it('moves to the next after signing, where a second press signs nothing', async () => {
    const api = await openList(lists({ overdue: [draft(VISIT_ID)] }));
    const next = `/api/clinical/visits/${TODAYS.visitId}`;
    api.answers[next] = () => json(200, visit({ id: TODAYS.visitId }));
    api.answers[`${next}/sign`] = () => json(200, signedVisit({ id: TODAYS.visitId }));
    await press(`راجع ووقّع زيارة ${NAME}`);
    await press('توقيع', review());
    expect(callsTo(api, `GET ${next}`)).toBe(1);
    expect(buttonNamed(review(), 'توقيع').disabled).toBe(true);
    await flush(900);
    await press('توقيع', review());
    // The last one: the list is back.
    expect(callsTo(api, `POST ${next}/sign`)).toBe(1);
    expect(noDialog()).toBe(true);
  });

  it('a toast that names a patient does not outlive the session', async () => {
    const api = await openList(lists({ overdue: [draft(VISIT_ID)], today: [] }));
    await press(`راجع ووقّع زيارة ${NAME}`);
    await press('توقيع', review());
    expect(toasts()).toContain(NAME);
    await flush(200);
    api.endSession('session_expired', 'idle');
    api.answers[`/api${DELETE}`] = () => errorAnswer(401, 'session_expired');
    await press('احذف الفارغة');
    await flush(200);
    // Nor in the hidden region that screen readers were told through.
    expect(document.body.textContent).not.toContain(NAME);
  });

  it('goes on in the list’s order; one with nothing to sign says what it needs', async () => {
    await openList();
    await press(`راجع ووقّع زيارة ${NAME}`);
    await press('التالية: 2 من 3', review());
    expect(review().textContent).toContain(OTHER.patient.displayName);
    expect(buttonNamed(review(), 'توقيع').disabled).toBe(true);
    expect(review().textContent).toContain('لا تُوقَّع زيارة فارغة');
    expect(hasButton(review(), 'التالية: 3 من 3')).toBe(true);
  });

  it('a visit that changed meanwhile is shown again, not signed', async () => {
    const api = await openList();
    await press(`راجع ووقّع زيارة ${NAME}`);
    api.answers[SIGN_API] = () => errorAnswer(409, 'stale');
    api.answers[VISIT_API] = () => json(200, visit({ version: 9 }));
    await press('توقيع', review());
    expect(one('[data-testid="review-problem"]').textContent).toContain('راجع ما يظهر الآن');
    api.answers[SIGN_API] = () => json(200, signedVisit());
    await press('توقيع', review());
    expect(bodiesOf(api, `/clinical/visits/${VISIT_ID}/sign`)[1]).toMatchObject({
      expectVersion: 9,
    });
  });

  it('no answer keeps it open; deleted elsewhere says so and reads the list again', async () => {
    const api = await openList();
    await press(`راجع ووقّع زيارة ${NAME}`);
    api.answers[SIGN_API] = () => errorAnswer(503, 'unavailable');
    await press('توقيع', review());
    expect(review().textContent).toContain('لم يصل الرد من الخادم');
    expect(buttonNamed(review(), 'توقيع').disabled).toBe(false);
    api.answers[SIGN_API] = () => errorAnswer(404, 'not_found');
    api.answers[VISIT_API] = () => errorAnswer(404, 'not_found');
    await press('توقيع', review());
    expect(review().textContent).toContain('لا زيارة هنا');
    expect(hasButton(review(), 'توقيع')).toBe(false);
  });
});

describe('the owner’s counts', () => {
  const COUNTS: Schemas['UnsignedByDoctor'] = {
    afterHours: 24,
    doctors: [
      { memberId: AID(706), name: DIMA.name, active: false, count: 4, oldestHours: 480 },
      { memberId: SAMER.memberId, name: SAMER.name, active: true, count: 3, oldestHours: 48 },
    ],
  };
  const openOwner = async (counts = COUNTS) => {
    const api = a05dApi('owner');
    api.session = {
      ...a05dSession('owner'),
      permissions: [...a05dSession('owner').permissions, 'clinical.setup.manage'],
    };
    api.answers[BY_DOCTOR] = () => json(200, counts);
    await openPage(api, PAGE);
    return api;
  };

  it('per doctor, those who left named so, and nothing of the owner’s own', async () => {
    expect(UnsignedByDoctor.safeParse(COUNTS).success).toBe(true);
    const api = await openOwner();
    const card = one('[data-testid="unsigned-by-doctor"]').textContent;
    expect(card).toContain('7 زيارات متأخرة · المدة 24 ساعة');
    expect(card).toContain('غادر العيادة');
    expect(card).toContain('أقدمها منذ يومين');
    expect(card).toContain('مسودات من غادر العيادة:');
    expect(callsTo(api, `GET ${API}`)).toBe(0);
  });

  it('says when no doctor has any', async () => {
    await openOwner({ afterHours: 24, doctors: [] });
    expect(document.body.textContent).toContain('لا زيارات متأخرة عند أي طبيب.');
  });

  it('who is neither is told whose the page is', async () => {
    await openPage(a07Api('assistant'), PAGE);
    expect(document.body.textContent).toContain('هذه القائمة للأطباء');
  });
});
