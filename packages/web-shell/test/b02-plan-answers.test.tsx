// Slice B-02-05, «ردود جديدة من التطبيق» (spec B-02a criteria 20, 25; design/screens/dental-plans/answers):
// what each patient said in one line, what is to be done about it, and who did it first.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { must } from './a03-support.ts';
import { AID, BRANCH } from './a04-support.ts';
import { closePage, hasButton, one, routerOf } from './a05d-support.ts';
import { sessionAs } from './a06-support.ts';
import { callsTo } from './a07-visit-support.ts';
import { pressIn } from './b01-teeth-support.ts';
import {
  ANSWERS_API,
  answerRow,
  answerRows,
  answersApi,
  CLEAN_ITEM,
  CROWN_ITEM,
  FILL_ITEM,
  openAnswers,
  ROOT_ITEM,
} from './b02-desk-support.ts';
import { lastBody, seen } from './b02-plans-support.ts';
import { flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

afterEach(async () => {
  vi.useRealTimers();
  await closePage();
});

const page = () => seen(document.body.textContent);
const said = (n = 0) => seen(must(answerRows()[n], 'a row').textContent);
const handledPath = (n: number) => `${ANSWERS_API}/${answerRow(n).id}/handled`;
const pressRow = async (n: number, name: string) => {
  await pressIn(must(answerRows()[n], 'a row'), name);
  await flush(80);
};

describe('what the patients said', () => {
  it('is a line each: whom to call, on which file, and what of how many', async () => {
    const api = await openAnswers(
      answersApi([
        answerRow(1),
        answerRow(2, {
          ...{ whole: false, yes: [FILL_ITEM, ROOT_ITEM], no: [CLEAN_ITEM, CROWN_ITEM], asked: 4 },
        }),
        answerRow(3, {
          ...{ whole: false, yes: [], no: [], open: [CROWN_ITEM], asked: 1 },
          guardian: { name: 'ولي تجريبي', relation: 'father' },
        }),
        // The other two of its five were answered before: «2 من 5» would leave them without a yes.
        answerRow(4, { whole: false, yes: [FILL_ITEM, ROOT_ITEM], no: [CROWN_ITEM] }),
      ]),
    );
    expect(document.querySelector('h1')?.textContent).toBe('ردود جديدة من التطبيق');
    expect(answerRows()).toHaveLength(4);
    expect(said(0)).toContain('مريضة تجريبية ب');
    expect(said(0)).toContain('ملف 1071');
    expect(said(0)).toContain('قبلت الخطة كلها: 5 علاجات');
    expect(said(1)).toContain('قبلت 2 من 4، ورفضت 2');
    expect(said(2)).toContain('يفكّر والدها في 1 من 1');
    expect(said(3)).toContain('قبلت علاجين، ورفضت «تاج زيركون، 46»');
    expect(
      must(answerRows()[0], 'a row').querySelector('a[href="tel:+963930000123"]'),
    ).not.toBeNull();
    expect(api.requested.filter((r) => r.startsWith(ANSWERS_API))).toHaveLength(1);
  });

  it('is read again each minute by itself, marked so that it keeps no session alive', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const api = answersApi([answerRow(1)]);
    const now = Date.now();
    api.session = {
      ...must(api.session, 'a session'),
      idleExpiresAt: new Date(now + 15 * 60_000).toISOString(),
      absoluteExpiresAt: new Date(now + 12 * 3_600_000).toISOString(),
    };
    await openAnswers(api);
    expect(api.background).not.toContain(ANSWERS_API);
    api.rows = [answerRow(1), answerRow(2)];
    await vi.advanceTimersByTimeAsync(60_500);
    await flush(80);
    expect(answerRows()).toHaveLength(2);
    expect(api.background.filter((p) => p === ANSWERS_API)).toHaveLength(1);
  });

  it('in «كل الفروع» says of which branch each is', async () => {
    const api = answersApi([answerRow(1), answerRow(2, { branchId: AID(990) })]);
    const session = must(api.session, 'a session');
    api.session = { ...session, branchId: null };
    api.answers['/api/me/clinics'] = () =>
      json(200, {
        clinics: [
          {
            ...{ tenantId: session.tenantId, name: 'عيادة تجريبية', status: 'active' },
            ...{ selectable: true, roles: ['receptionist'], tenantWide: true, solo: false },
            lastActiveAt: null,
            branches: [
              { id: BRANCH, name: 'فرع الشهباء' },
              { id: AID(990), name: 'فرع اعزاز' },
            ],
          },
        ],
        invitations: [],
      });
    await openAnswers(api);
    expect(said(0)).toContain('ملف 1071 · فرع الشهباء');
    expect(said(1)).toContain('ملف 1072 · فرع اعزاز');
  });

  it('refused whole, and one who took back a treatment that is still booked', async () => {
    const startsAt = new Date(Date.now() + 3 * 86_400_000).toISOString();
    const booking = { id: crypto.randomUUID(), startsAt };
    await openAnswers(
      answersApi([
        answerRow(1, { whole: false, yes: [], no: [], open: [ROOT_ITEM], takesBack: booking }),
        answerRow(2, { whole: false, yes: [], no: [FILL_ITEM, CLEAN_ITEM], asked: 2 }),
      ]),
    );
    expect(said(0)).toContain(`تراجعت عن «${ROOT_ITEM.name}، 46»، ولها موعد`);
    expect(said(0)).toContain('الموعد باقٍ. راجع في الخطة ما حُجز معه قبل إلغائه');
    for (const name of ['افتح الموعد، مريضة تجريبية ب', 'افتح الخطة، مريضة تجريبية ب'])
      expect(hasButton(must(answerRows()[0], 'a row'), name)).toBe(true);
    expect(said(1)).toContain('رفضت الخطة كلها');
  });

  it('says that none waits', async () => {
    await openAnswers(answersApi([]));
    expect(page()).toContain('لا ردود تنتظر');
    expect(page()).toContain('يظهر هنا كل قبول أو رفض يصل من تطبيق المريض.');
  });

  it('says how many more there are than it shows', async () => {
    const api = answersApi([answerRow(1)]);
    api.answers[ANSWERS_API] = () => json(200, { rows: [answerRow(1)], count: 230 });
    await openAnswers(api);
    expect(page()).toContain('يظهر هنا أول 1 من 230.');
  });

  it('a failure is never «none»', async () => {
    const api = answersApi([answerRow(1)]);
    const answer = must(api.answers[ANSWERS_API], 'an answer');
    api.answers[ANSWERS_API] = () => errorAnswer(503, 'unavailable');
    await openAnswers(api);
    expect(page()).toContain('تعذّر تحميل الردود');
    expect(page()).not.toContain('لا ردود تنتظر');
    api.answers[ANSWERS_API] = answer;
    await pressIn(document, 'إعادة المحاولة');
    await flush(80);
    expect(answerRows()).toHaveLength(1);
  });
});

describe('what is done about it', () => {
  it('opens the plan on the patient’s file, by ids alone', async () => {
    await openAnswers(answersApi([answerRow(1)]));
    await pressRow(0, 'افتح الخطة، مريضة تجريبية ب');
    const { pathname, search } = routerOf().state.location;
    expect(pathname).toBe(`/patients/${answerRow(1).patient.id}`);
    expect(search).toEqual({ tab: 'plans', plan: answerRow(1).planId });
  });

  it('«تمت متابعته» takes it off the list, and says where it is kept', async () => {
    const api = await openAnswers(answersApi([answerRow(1), answerRow(2)]));
    await pressRow(0, 'تمت متابعته، مريضة تجريبية ب');
    expect(answerRows()).toHaveLength(1);
    expect(page()).toContain('خرج رد مريضة تجريبية ب من القائمة، ويبقى محفوظًا في خطتها.');
    expect(Object.keys(lastBody(api, handledPath(1)))).toEqual(['commandId']);
    // Pressed by a slip: the way back to the patient is there.
    await pressIn(document, 'افتح الخطة، مريضة تجريبية ب');
    expect(routerOf().state.location.pathname).toBe(`/patients/${answerRow(1).patient.id}`);
  });

  it('a colleague was first: who, and the list again', async () => {
    const api = await openAnswers(answersApi([answerRow(1)]));
    api.answers[handledPath(1)] = () => {
      api.rows = [];
      return errorAnswer(409, 'already_handled', {
        answerHandled: { at: '2026-12-03T07:12:00.000Z', byName: 'لين تجريبية' },
      });
    };
    await pressRow(0, 'تمت متابعته، مريضة تجريبية ب');
    expect(page()).toContain('سبقك لين تجريبية إلى متابعة رد مريضة تجريبية ب');
    expect(answerRows()).toHaveLength(0);
  });

  it('a lost answer keeps the row, and the same press sends the same command', async () => {
    const api = await openAnswers(answersApi([answerRow(1)]));
    const answer = must(api.answers[handledPath(1)], 'an answer');
    api.answers[handledPath(1)] = () => errorAnswer(503, 'unavailable');
    await pressRow(0, 'تمت متابعته، مريضة تجريبية ب');
    expect(page()).toContain('لم تُحفظ متابعة رد مريضة تجريبية ب.');
    expect(answerRows()).toHaveLength(1);
    api.answers[handledPath(1)] = answer;
    await pressRow(0, 'تمت متابعته، مريضة تجريبية ب');
    const ids = (api.bodies[handledPath(1)] ?? []).map(
      (b) => (b as { commandId: string }).commandId,
    );
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(1);
  });
});

describe('who opens it', () => {
  it('not a member who takes no answers', async () => {
    const api = await openAnswers(answersApi([answerRow(1)], ['appointments.view']));
    expect(page()).toContain('الردود لمن يسجّل ردود المرضى');
    expect(callsTo(api, `GET ${ANSWERS_API}`)).toBe(0);
  });

  it('a support session reads no name and no phone, and follows nothing up', async () => {
    const hidden = answerRow(1, { phone: null });
    const api = answersApi([{ ...hidden, patient: { ...hidden.patient, name: null } }]);
    api.session = { ...sessionAs('support'), branchId: BRANCH };
    await openAnswers(api);
    expect(page()).toContain('جلسة دعم للقراءة فقط');
    expect(said()).toContain('مريض');
    expect(one('[data-testid="plan-answer"]').querySelector('a[href^="tel:"]')).toBeNull();
    expect(page()).not.toContain('تمت متابعته');
  });
});
