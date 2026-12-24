// Slice A-08-06: «الوصفات» of a visit (spec A-08 criteria 5, 11): its drafts and what was issued, a new
// prescription begun once however often it is pressed, and the question before a visit is signed
// over a draft: open it, or delete it and go on to sign.
import { afterEach, describe, expect, it } from 'vitest';
import { must } from './a03-support.ts';
import { at } from './a05-board-support.ts';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  noDialog,
  one,
  openPage,
  routerOf,
} from './a05d-support.ts';
import { until } from './a06o-support.ts';
import { signedVisit, VISIT_API, VISIT_ID, VISIT_PAGE, type Visit } from './a07-visit-support.ts';
import { documentRow } from './a08-documents-support.ts';
import {
  draftRow,
  issued,
  line,
  PARACETAMOL,
  prescription,
  RX_API,
  RX_PAGE,
  rxPage,
  rxServer,
  rxVisit,
} from './a08-prescription-support.ts';
import { click, flush } from './render.tsx';
import { errorAnswer, json } from './support.ts';

afterEach(closePage);

const asks = (words: string) => !noDialog() && dialog().textContent.includes(words);
const card = () => one('[data-testid="visit-prescriptions"]');
const ADD = `/clinical/visits/${VISIT_ID}/prescriptions`;

const open = async (shown: Visit) => {
  const server = rxServer(prescription([line(1, PARACETAMOL)]));
  const held = { visit: shown };
  server.api.answers[VISIT_API] = () => json(200, held.visit);
  await openPage(server.api, VISIT_PAGE);
  return { ...server, visitHeld: held };
};

describe('the card', () => {
  it('begins one prescription, whatever becomes of the first answer, and opens it', async () => {
    const { api, visitHeld } = await open(rxVisit());
    expect(card().textContent).toContain('لا وصفة في هذه الزيارة');
    api.answers[`/api${ADD}`] = () => Promise.reject(new TypeError('Failed to fetch'));
    await click(buttonNamed(card(), 'وصفة جديدة'));
    expect(card().textContent).toContain('لم تُنشأ الوصفة');
    api.answers[`/api${ADD}`] = () => json(200, prescription([]));
    await click(buttonNamed(card(), 'وصفة جديدة'));
    await until(() => routerOf().state.location.pathname === RX_PAGE, 'the prescription');
    const sent = bodiesOf(api, ADD) as { commandId: string }[];
    expect(sent).toHaveLength(2);
    expect(sent[0]?.commandId).toBe(sent[1]?.commandId);
    // Back in the visit, the card has it: the visit is read again.
    visitHeld.visit = rxVisit({ prescriptions: [draftRow(1)] });
    await until(() => document.querySelector('[data-testid="rx-bar"]') !== null, 'its page');
    await click(
      must(
        [...one('[data-testid="rx-bar"]').querySelectorAll('a')].find((a) =>
          a.textContent.includes('العودة إلى الزيارة'),
        ),
      ),
    );
    await until(
      () => document.querySelector('[data-testid="visit-prescriptions"] a') !== null,
      'the draft in the card',
    );
  });

  it('shows a draft to go on with, and what was issued or cancelled by its number', async () => {
    const cancelled = { at: at('10:30'), reasonKey: 'wrong_content' as const, note: null };
    await open(
      rxVisit({
        prescriptions: [
          draftRow(3),
          documentRow(issued(), ['Paracetamol 500 mg', 'شراب مهدئ 120 mg/5 ml', 'شاي']),
          documentRow(
            issued({ id: VISIT_ID, number: '2026-000124', state: 'cancelled', cancelled }),
          ),
        ],
      }),
    );
    // Each Latin part in its own order, or «120 mg/5 ml» is read backwards.
    expect(card().textContent).toContain(
      '\u2066Paracetamol 500 mg\u2069، شراب مهدئ \u2066120 mg/5 ml\u2069، شاي',
    );
    expect(hasButton(card(), 'افتح وصفة \u20662026-000124\u2069')).toBe(true);
    expect(card().textContent).toContain('3 أدوية');
    expect(card().textContent).toContain('\u20662026-000123\u2069');
    expect(card().textContent).toContain('ملغاة');
    expect(card().querySelector('a')?.getAttribute('href')).toBe(RX_PAGE);
    expect(card().querySelector('a')?.textContent).toBe('أكمل');
  });

  it('of another doctor’s visit is read, with nothing to begin', async () => {
    await open(rxVisit({ own: false, allowed: [], prescriptions: [draftRow(2, 0, [])] }));
    expect(hasButton(card(), 'وصفة جديدة')).toBe(false);
    expect(card().querySelector('a')?.textContent).toBe('اقرأ');
  });

  it('a replacement’s draft is gone on with in a signed visit too', async () => {
    await open(rxVisit({ allowed: [], prescriptions: [draftRow()] }));
    expect(hasButton(card(), 'وصفة جديدة')).toBe(false);
    expect(card().querySelector('a')?.textContent).toBe('أكمل');
  });
});

describe('«توقيع» over a draft', () => {
  const asked = async (prescriptions: Visit['prescriptions'] = [draftRow(2)]) => {
    const server = await open(rxVisit({ prescriptions }));
    await click(buttonNamed(document, 'توقيع'));
    await until(() => !noDialog(), 'the question');
    return server;
  };

  it('asks first, and opens the draft', async () => {
    await asked();
    expect(dialog().textContent).toContain('في الزيارة وصفة لم تصدر');
    expect(dialog().textContent).toContain('وصفة مسودة فيها دواءان');
    await click(buttonNamed(dialog(), 'افتح الوصفة'));
    await until(() => routerOf().state.location.pathname === RX_PAGE, 'the prescription');
  });

  it('deletes it over the version it has now, then asks to sign as always', async () => {
    const { api, visitHeld } = await asked();
    api.answers[RX_API] = () => {
      if (api.calls.at(-1) !== `DELETE ${RX_API}`) return json(200, rxPage());
      visitHeld.visit = rxVisit({ version: 4 });
      return new Response(null, { status: 204 });
    };
    await click(buttonNamed(dialog(), 'احذف المسودة ووقّع'));
    await until(() => asks('توقيع زيارة'), 'the signing question');
    expect(api.requested).toContain(`${RX_API}?expectVersion=2`);
    api.answers[`${VISIT_API}/sign`] = () => json(200, signedVisit());
    await click(buttonNamed(dialog(), 'وقّع الزيارة'));
    await until(() => one('[data-testid="visit"]').dataset['state'] === 'signed', 'the signature');
    expect(bodiesOf(api, `/clinical/visits/${VISIT_ID}/sign`)).toMatchObject([
      { expectVersion: 4 },
    ]);
  });

  it('a draft that could not be deleted leaves the question, and signs nothing', async () => {
    const { api } = await asked();
    api.answers[RX_API] = () => errorAnswer(500, 'internal_error');
    await click(buttonNamed(dialog(), 'احذف المسودة ووقّع'));
    await flush(60);
    expect(dialog().textContent).toContain('لم تُحذف المسودة');
    expect(api.calls.some((c) => c.endsWith('/sign'))).toBe(false);
  });

  it('is asked too when the draft was begun after the signing question', async () => {
    const { api, visitHeld } = await asked([]);
    expect(dialog().textContent).not.toContain('وصفة لم تصدر');
    const { draft } = draftRow(1);
    api.answers[`${VISIT_API}/sign`] = () =>
      errorAnswer(409, 'draft_prescription', { drafts: [must(draft)] });
    visitHeld.visit = rxVisit({ prescriptions: [draftRow(1)] });
    await click(buttonNamed(dialog(), 'وقّع الزيارة'));
    await until(() => asks('وصفة لم تصدر'), 'the question');
  });
});
