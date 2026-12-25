// Reception's side of the patient app (slice A-11b-06): `A11bArrival` (spec A-11b criterion 35), an
// arrival the patient recorded, taken back until the call; and `A11bIdentity` (criteria 12, 17, 65),
// whose account it is from the identity paper, with neither the phone nor the account shown.
import { ConfirmIdentity, UndoArrivalRequest } from '@shifa/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  boardApi,
  cardOf,
  closeBoard,
  dialog,
  noDialog,
  openBoard,
  toasts,
} from './a05-board-bench.tsx';
import {
  E_FIRST,
  FIRST,
  FIRST_NAME,
  SAMER,
  SECOND,
  samerCard,
  today,
} from './a05-board-support.ts';
import { bodiesOf, buttonNamed, closePage, one, openPage, routerOf } from './a05d-support.ts';
import { APP_CODE, claim, receptionApi } from './a09-reception-support.ts';
import { ID, traces } from './a09-support.ts';
import { click, flush, type } from './render.tsx';
import { errorAnswer, type FakeApi, json } from './support.ts';

afterEach(async () => {
  await closeBoard();
  await closePage();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('an arrival the patient recorded', () => {
  const ALONE = { ...FIRST, arrivedBy: 'patient' as const };
  const UNDO = `/appointments/${E_FIRST}/undo-arrival`;
  const NOT_HERE = `لم يصل: ${FIRST_NAME}`;
  const board = () => {
    const card = samerCard({ waiting: [ALONE, SECOND] });
    const day = { ...today(), cards: [card] };
    const bench = boardApi('reception', day);
    return { bench, card };
  };

  it('is marked on its own row only, and taken back after one question', async () => {
    const { bench, card } = board();
    await openBoard(bench);
    const shown = cardOf(SAMER.name);
    expect(shown.textContent.match(/سجّل وصوله بنفسه/g)).toHaveLength(1);
    await click(buttonNamed(shown, NOT_HERE));
    expect(dialog().textContent).toContain(`إلغاء تسجيل وصول ${FIRST_NAME}؟`);
    expect(bodiesOf(bench.api, UNDO)).toEqual([]);
    const back = { ...ALONE, status: 'confirmed' as const, arrivedAt: null, arrivedBy: null };
    bench.api.answers[`/api${UNDO}`] = () =>
      json(200, {
        card: samerCard({ version: 8, waiting: [SECOND], notArrived: [back] }),
        entry: back,
      });
    await click(buttonNamed(dialog(), 'ألغِ تسجيل الوصول'));
    await flush(80);
    const [sent] = bodiesOf(bench.api, UNDO);
    expect(() => UndoArrivalRequest.parse(sent)).not.toThrow();
    expect(sent).toMatchObject({ expectVersion: card.version });
    expect(noDialog()).toBe(true);
    expect(toasts()).toContain(`أُلغي تسجيل وصول ${FIRST_NAME}.`);
    expect(cardOf(SAMER.name).textContent).not.toContain('سجّل وصوله بنفسه');
  });

  it('one that was called meanwhile says so and changes nothing', async () => {
    const { bench } = board();
    await openBoard(bench);
    await click(buttonNamed(cardOf(SAMER.name), NOT_HERE));
    bench.api.answers[`/api${UNDO}`] = () => errorAnswer(409, 'not_self_recorded');
    await click(buttonNamed(dialog(), 'ألغِ تسجيل الوصول'));
    await flush(80);
    expect(toasts()).toContain('ولم يعد تسجيلًا من التطبيق');
  });
});

describe('whose account it is, from the identity paper', () => {
  const main = () => one('main');
  const PATH = `/patients/identity-claims/${ID(95)}/confirm`;
  const press = async (name: string) => {
    await click(buttonNamed(main(), name));
    await flush(80);
  };
  const fields = () => [...main().querySelectorAll('input')].filter((i) => i.type !== 'checkbox');
  async function openIdentity(): Promise<FakeApi> {
    const api = receptionApi('reception', ['patients.view', 'patients.phone.verify']);
    await openPage(api, '/patients/verify-phone');
    api.answers['/api/patients/phone-claims/find'] = () =>
      json(200, claim({ kind: 'identity', phone: null, charts: [] }));
    await type(one('input', main()) as HTMLInputElement, APP_CODE);
    await press('تحقق');
    return api;
  }
  async function fill(words: readonly string[]) {
    for (const [i, word] of words.entries()) {
      const field = fields()[i];
      if (!field) throw new Error(`no field ${String(i)}`);
      await type(field, word);
    }
  }
  const PAPER = ['ليان', 'سمير', 'العينة', '1992'] as const;

  it('sends the names and the year as the paper writes them, once it was seen', async () => {
    const api = await openIdentity();
    expect(main().textContent).toContain('لا نعرض لك الحساب');
    await fill(PAPER);
    expect(buttonNamed(main(), 'تأكد').disabled).toBe(true);
    await click(one('[role="checkbox"]', main()));
    api.answers[`/api${PATH}`] = () => json(200, { match: true });
    await press('تأكد');
    const [body] = bodiesOf(api, PATH);
    expect(() => ConfirmIdentity.parse(body)).not.toThrow();
    expect(body).toMatchObject({
      given: PAPER[0],
      father: PAPER[1],
      family: PAPER[2],
      birthYear: 1992,
      idSeen: true,
    });
    expect(main().textContent).toContain('تطابقت الهوية.');
    // What the paper says stays in the page.
    const kept = `${traces()}\n${api.requested.join('\n')}\n${routerOf().state.location.href}`;
    for (const word of PAPER) expect(kept).not.toContain(word);
  });

  it('says only that they do not agree, how many tries are left, and when it is over', async () => {
    const api = await openIdentity();
    await fill([PAPER[0], '', PAPER[2], '1982']);
    await click(one('[role="checkbox"]', main()));
    api.answers[`/api${PATH}`] = () => errorAnswer(409, 'no_match', { attemptsLeft: 2 });
    await press('تأكد');
    expect(bodiesOf(api, PATH)[0]).toMatchObject({ father: null });
    expect(main().textContent).toContain('بقيت محاولتان');
    expect(fields()[3]?.value).toBe('1982');
    api.answers[`/api${PATH}`] = () => errorAnswer(409, 'claim_stopped');
    await press('تأكد');
    expect(main().textContent).toContain('لم تتطابق الهوية عدة مرات');
    await press('رمز جديد');
    expect(fields()).toHaveLength(1);
  });

  it('asks for what is missing before anything is sent, and an old code is over', async () => {
    const api = await openIdentity();
    await fill([PAPER[0], '', '', '92']);
    await click(one('[role="checkbox"]', main()));
    await press('تأكد');
    expect(bodiesOf(api, PATH)).toEqual([]);
    expect(main().textContent).toContain('اكتب سنة من أربعة أرقام');
    await fill(PAPER);
    api.answers[`/api${PATH}`] = () => errorAnswer(410, 'code_expired');
    await press('تأكد');
    expect(main().textContent).toContain('انتهت مدة الرمز.');
  });
});
