// Slice A-08-06 review (2026-12-24), regression tests of its findings: a dose typed is never rounded;
// a reason answers the allergy it was given for and no other; going back never erases what another
// device wrote; the check never says «no known allergy» of a file that has one; a draft written in
// since the question is not deleted; and «خروج» does not lose words that were not saved.
import { afterEach, describe, expect, it } from 'vitest';
import { must } from './a03-support.ts';
import { goOffline } from './a04s-support.ts';
import { at } from './a05-board-support.ts';
import { buttonNamed, closePage, dialog, noDialog, openPage, routerOf } from './a05d-support.ts';
import { until } from './a06o-support.ts';
import { VISIT_API, VISIT_PAGE } from './a07-visit-support.ts';
import {
  ADVICE,
  bar,
  editor,
  inEditor,
  lineAt,
  lineCount,
  open,
  part,
  willPrint,
} from './a08-prescription-page.ts';
import {
  AMOXICILLIN,
  draftRow,
  drug,
  IBUPROFEN,
  line,
  MATCH,
  PARACETAMOL,
  PENICILLIN,
  prescription,
  RX_API,
  RX_ID,
  RX_PAGE,
  rxPage,
  rxServer,
  rxVisit,
} from './a08-prescription-support.ts';
import { click, field, flush, type } from './render.tsx';
import { json } from './support.ts';

let online: (() => Promise<void>) | null = null;
afterEach(async () => {
  await online?.();
  online = null;
  await closePage();
});

const DOSE = 'الجرعة الواحدة';
const leaveField = async (input: HTMLInputElement) => {
  input.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
  input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
  await flush();
};

describe('a number typed', () => {
  it.each(['0.25', '0.75', '3'])('%s stays as it was written once the field is left', async (n) => {
    const { saves } = await open(rxServer(prescription([line(1, PARACETAMOL)])));
    await click(buttonNamed(lineAt(1), 'عدّل Paracetamol'));
    const input = field(editor(), DOSE);
    await type(input, n);
    await leaveField(input);
    expect(field(editor(), DOSE).value).toBe(n);
    await until(() => saves().at(-1)?.lines[0]?.dose?.amount === n, 'the dose');
  });

  it('refused is no dose at all, and stays to be mended', async () => {
    await open(rxServer(prescription([line(1, PARACETAMOL)])));
    await click(buttonNamed(lineAt(1), 'عدّل Paracetamol'));
    await type(field(editor(), DOSE), '0.12345');
    expect(field(editor(), DOSE).value).toBe('0.12345');
    expect(willPrint()).toContain('ينقص');
  });

  it('of hours may be cleared and typed again', async () => {
    await open(rxServer(prescription([line(1, PARACETAMOL)])));
    await click(buttonNamed(lineAt(1), 'عدّل Paracetamol'));
    await click(inEditor('كل عدد ساعات'));
    const hours = () => field(editor(), 'كل كم ساعة');
    await type(hours(), '');
    expect(willPrint()).toContain('ينقص');
    await type(hours(), '6');
    expect(willPrint()).toContain('كل 6 ساعات');
  });

  it('patches are counted, never guessed to be one', async () => {
    const patch = drug('patch', { nameLatin: 'Fentanyl', form: 'patch', group: 'opioids' });
    const dose = { unit: 'application' as const, amount: null, asNeeded: false, timing: null };
    const span = { duration: { unit: 'day' as const, count: 3 } };
    const lines = [
      line(1, patch, {
        dose: { ...dose, ...span, frequency: { kind: 'once', value: null } },
        quantity: null,
      }),
    ];
    await open(rxServer(prescription(lines)));
    expect(lineAt(1).textContent).toContain('ينقص');
    expect(lineAt(1).textContent).not.toContain('لصاقة واحدة');
  });
});

const ACK = `${RX_API}/lines/${line(2, AMOXICILLIN).id}/acknowledgement`;

describe('a reason', () => {
  const twoDrugs = () => rxServer(prescription([line(1, PARACETAMOL), line(2, AMOXICILLIN)]));
  const worse = {
    ...MATCH,
    allergies: [{ ...PENICILLIN, reaction: 'صدمة تأقية', severity: 'severe' as const }],
  };
  const goOn = async () => {
    await click(buttonNamed(lineAt(2), 'لا بديل مناسب'));
    await click(buttonNamed(lineAt(2), 'أقرّ وأكمل'));
  };

  it('is not sent for an allergy corrected since it was shown', async () => {
    const server = await open(twoDrugs());
    server.api.answers[ACK] = () => json(500, {});
    const [first, second] = server.held.rx.lines;
    server.held.rx = {
      ...server.held.rx,
      lines: [must(first), { ...must(second), safety: worse }],
    };
    await type(field(part('advice'), ADVICE), 'راحة');
    await goOn();
    await until(() => lineAt(2).textContent.includes('صدمة تأقية'), 'the allergy as it is now');
    expect(server.api.calls).not.toContain(`PUT ${ACK}`);
    expect(bar()).toContain('ينتظر قرارك');
  });

  it('kept over another allergy than the one shown is asked for again', async () => {
    const { api } = await open(twoDrugs());
    const acknowledgement = { reason: 'لا بديل مناسب', at: at('10:47') };
    api.answers[ACK] = () =>
      json(200, {
        line: { ...line(2, AMOXICILLIN), safety: { ...worse, acknowledgement } },
        version: 3,
        updatedAt: at('10:47'),
      });
    await goOn();
    await until(() => lineAt(2).textContent.includes('صدمة تأقية'), 'the allergy as it is now');
    expect(bar()).toContain('ينتظر قرارك');
  });
});

describe('another device', () => {
  it('ends the way back: what it wrote is not erased', async () => {
    const server = await open(rxServer(prescription([line(1, PARACETAMOL), line(2, IBUPROFEN)])));
    server.held.rx = { ...server.held.rx, version: 7, advice: 'سوائل' };
    await click(buttonNamed(lineAt(2), 'احذف Ibuprofen'));
    expect(document.querySelector('[data-testid="undo-strip"]')).not.toBeNull();
    await until(() => document.querySelector('[data-testid="rx-stale"]') !== null, 'the question');
    await click(buttonNamed(document, 'أبقِ المحفوظ'));
    expect(lineCount()).toBe(2);
    expect(document.querySelector('[data-testid="undo-strip"]')).toBeNull();
  });

  it('recorded an allergy: the page is read again once, and never says there is none', async () => {
    const none = prescription([line(1, PARACETAMOL)]);
    const server = await open(rxServer(none, { alerts: [] }));
    await flush(700);
    expect(part('checks').textContent).toContain('لا تطابق مع الحساسية المسجّلة في الملف');
    expect(part('checks').textContent).not.toContain('لا حساسية دوائية معروفة');
    expect(server.api.calls.filter((c) => c === `GET ${RX_API}`)).toHaveLength(2);
  });

  it('wrote in the draft since the signing question: it stays, and is asked about again', async () => {
    const server = rxServer(prescription([line(1, PARACETAMOL)]));
    let shown = rxVisit({ prescriptions: [draftRow(1)] });
    server.api.answers[VISIT_API] = () => json(200, shown);
    await openPage(server.api, VISIT_PAGE);
    await click(buttonNamed(document, 'توقيع'));
    await until(() => !noDialog(), 'the question');
    const updatedAt = at('10:50');
    shown = rxVisit({
      prescriptions: [{ draft: { id: RX_ID, lineCount: 4, updatedAt }, document: null }],
    });
    server.api.answers[RX_API] = () => json(200, rxPage(prescription(undefined, { updatedAt })));
    await click(buttonNamed(dialog(), 'احذف المسودة ووقّع'));
    await until(() => dialog().textContent.includes('4 أدوية'), 'the question again');
    expect(server.api.calls).not.toContain(`DELETE ${RX_API}`);
  });
});

describe('«خروج»', () => {
  it('asks when what is typed is not saved, and staying keeps it', async () => {
    const { api } = await open();
    online = await goOffline();
    await type(field(part('advice'), ADVICE), 'راحة');
    await click(buttonNamed(document, 'خروج'));
    await until(() => !noDialog(), 'the question');
    expect(dialog().textContent).toContain('مغادرة الوصفة قبل حفظها؟');
    await click(buttonNamed(dialog(), 'البقاء في الوصفة'));
    expect(routerOf().state.location.pathname).toBe(RX_PAGE);
    expect(field(part('advice'), ADVICE).value).toBe('راحة');
    expect(api.calls.some((c) => c.includes('sign-out'))).toBe(false);
  });

  it('saves it first when it can', async () => {
    const { held } = await open();
    await type(field(part('advice'), ADVICE), 'راحة');
    await click(buttonNamed(document, 'خروج'));
    await until(() => held.rx.advice === 'راحة', 'the save');
  });
});
