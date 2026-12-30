// Slice B-02-05, «ردود جديدة من التطبيق» (spec B-02a criteria 20, 25; design/screens/dental-plans/answers):
// what each patient said in one line, what is to be done about it, and who did it first.
import { afterEach, describe, expect, it } from 'vitest';
import { must } from './a03-support.ts';
import { BRANCH } from './a04-support.ts';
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

afterEach(closePage);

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
        answerRow(2, { whole: false, yes: [FILL_ITEM, ROOT_ITEM], no: [CLEAN_ITEM, CROWN_ITEM] }),
        answerRow(3, {
          ...{ whole: false, yes: [], no: [], open: [CROWN_ITEM] },
          guardian: { name: 'ولي تجريبي', relation: 'father' },
        }),
      ]),
    );
    expect(document.querySelector('h1')?.textContent).toBe('ردود جديدة من التطبيق');
    expect(answerRows()).toHaveLength(3);
    expect(said(0)).toContain('مريضة تجريبية ب');
    expect(said(0)).toContain('ملف 1071');
    expect(said(0)).toContain('قبلت الخطة كلها: 5 علاجات');
    expect(said(1)).toContain('قبلت 2 من 5، ورفضت 2');
    expect(said(2)).toContain('يفكّر والدها في 1 من 5');
    expect(
      must(answerRows()[0], 'a row').querySelector('a[href="tel:+963930000123"]'),
    ).not.toBeNull();
    // Read by itself: it keeps no session alive, and nothing of a patient is in its address.
    expect(api.requested.filter((r) => r.startsWith(ANSWERS_API))).toHaveLength(1);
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
    expect(said(0)).toContain('الموعد باقٍ حتى تلغيه');
    expect(hasButton(must(answerRows()[0], 'a row'), 'افتح الموعد، مريضة تجريبية ب')).toBe(true);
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
