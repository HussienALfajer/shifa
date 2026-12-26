// Slice A-08-06: «الوصفة» on the real shell over a server that keeps the draft (spec A-08 criteria 3–8,
// 13–16, 38–42, 45, 54; the states of `A08Prescription`): drugs are added by search, favourite,
// template, last prescription or free text; the editor says what will be printed; an allergy asks
// for a decision; what cannot be compared is said, never «safe».
import { afterEach, describe, expect, it } from 'vitest';
import { must } from './a03-support.ts';
import { AID } from './a04-support.ts';
import { at } from './a05-board-support.ts';
import {
  bodiesOf,
  buttonNamed,
  closePage,
  dialog,
  hasButton,
  inputOf,
  noDialog,
  one,
} from './a05d-support.ts';
import { until } from './a06o-support.ts';
import { diagnosis, GASTRITIS, ofList, PHARYNX } from './a07-diagnosis-support.ts';
import { callsTo, choose, VISIT_API } from './a07-visit-support.ts';
import {
  ADVICE,
  bar,
  editing,
  editor,
  empty,
  inEditor,
  lineAt,
  lineCount,
  open,
  option,
  page,
  part,
  savedNow,
  saveState,
  search,
  willPrint,
} from './a08-prescription-page.ts';
import {
  AMOXICILLIN,
  dose,
  drug,
  EYE_DROPS,
  freeLineOf,
  IBUPROFEN,
  LAST_API,
  line,
  MATCH,
  PARACETAMOL,
  PENICILLIN,
  prescription,
  RX_API,
  rxServer,
  rxVisit,
  START_API,
  start,
  TEMPLATES_API,
  unchecked,
} from './a08-prescription-support.ts';
import { click, field, flush, type } from './render.tsx';
import { errorAnswer, json } from './support.ts';

afterEach(closePage);

describe('the page', () => {
  it('keeps the patient, the allergy and what is checked in view, and reads the draft once', async () => {
    const { api } = await open();
    expect(page().textContent).toContain('الوزن 64.0 كغ');
    expect(page().textContent).toContain('بنسلين');
    expect(part('drugs').textContent).toContain('دواء واحد · الحد 15');
    expect(lineAt(1).textContent).toContain('Paracetamol');
    expect(lineAt(1).textContent).toContain('بعد الطعام');
    expect(part('checks').textContent).toContain('دواء واحد: لا تطابق مع حساسية بنسلين');
    expect(part('checks').textContent).toContain('لا يفحص شفاء تداخل الأدوية');
    expect(part('checks').textContent).not.toContain('آمن');
    expect(callsTo(api, `GET ${RX_API}`)).toBe(1);
  });

  it('a new one: what to do first, and nothing asked to be saved', async () => {
    const { saves } = await open(empty());
    expect(part('drugs').textContent).toContain('لا أدوية بعد');
    expect(saveState().textContent).toContain('تُحفظ وحدها');
    await flush(1200);
    expect(saves()).toHaveLength(0);
  });

  it('issuing says what stands in its way, and is there once nothing does', async () => {
    await open(rxServer(prescription([line(1, PARACETAMOL), line(2, AMOXICILLIN)])));
    expect(buttonNamed(part('bar'), 'معاينة وإصدار').disabled).toBe(true);
    expect(bar()).toContain('دواء واحد ينتظر قرارك بسبب الحساسية');
    await click(buttonNamed(lineAt(2), 'احذف Amoxicillin'));
    expect(bar()).not.toContain('ينتظر قرارك');
    expect(buttonNamed(part('bar'), 'معاينة وإصدار').disabled).toBe(false);
  });

  // OD-320: issuing does not offer it either.
  it('names as today’s diagnosis none that ended in the visit', async () => {
    const server = rxServer();
    const current = diagnosis(ofList(PHARYNX));
    const ended = diagnosis(ofList(GASTRITIS), { id: AID(764), status: 'resolved' });
    server.api.answers[VISIT_API] = () => json(200, rxVisit({ diagnoses: [current, ended] }));
    await open(server);
    expect(part('from-file').textContent).toContain(PHARYNX.nameAr);
    expect(part('from-file').textContent).not.toContain(GASTRITIS.nameAr);
  });

  it('is for reading when the draft is another doctor’s', async () => {
    const server = rxServer(prescription([line(1, AMOXICILLIN)], { allowed: [] }));
    server.api.answers[VISIT_API] = () => json(200, rxVisit({ own: false, allowed: [] }));
    await open(server);
    expect(saveState().textContent).toContain('للقراءة فقط');
    expect(document.querySelector('[data-testid="drug-search"]')).toBeNull();
    expect(hasButton(document, 'عدّل Amoxicillin')).toBe(false);
    expect(hasButton(document, 'أقرّ وأكمل: حساسية مسجّلة: بنسلين (شديدة)')).toBe(false);
    expect(lineAt(1).textContent).toContain('حساسية مسجّلة: بنسلين');
    expect(server.api.calls).not.toContain(`GET ${START_API}`);
  });
});

describe('adding a drug', () => {
  it('by its name: the allergy is said before it is picked, and it is checked at once', async () => {
    const { api, saves } = await open(empty());
    await search('amox');
    expect(option('Amoxicillin').textContent).toContain('حساسية مسجّلة');
    expect(bodiesOf(api, '/clinical/drugs/search')).toEqual([
      { query: 'amox', prescriptionId: prescription().id },
    ]);
    expect(api.requested.some((r) => r.includes('amox'))).toBe(false);
    await click(option('Amoxicillin'));
    expect(editing()).toBe(true);
    // No dose is proposed.
    expect(willPrint()).toContain('ينقص: الجرعة، عدد المرات، المدة');
    await savedNow();
    expect(saves()[0]?.lines[0]?.drug).toEqual({ source: 'platform', id: AMOXICILLIN.id });
    expect(lineAt(1).querySelector('[role="alert"]')?.textContent).toContain(
      '«أموكسيسيلين» من مجموعة «البنسلينات»',
    );
  });

  it('by one press from the favourites, with its usual dose', async () => {
    const { saves } = await open(empty());
    await click(
      must(
        [...part('drugs').querySelectorAll('button')].find(
          (b) => b.getAttribute('aria-label')?.includes('Paracetamol') === true,
        ),
        'favourite',
      ),
    );
    expect(editing()).toBe(false);
    expect(lineAt(1).textContent).toContain('حبة واحدة');
    await savedNow();
    expect(saves()[0]?.lines[0]).toMatchObject({
      dose: dose(),
      quantity: { value: null, computed: true },
    });
  });

  it('as free text: its instructions are typed, and it is never said to be checked', async () => {
    const { saves } = await open(empty());
    await search('شاي بابونج');
    expect(part('drugs').textContent).toContain('لا دواء بهذا الاسم');
    await click(option('نصًا حرًا'));
    expect(saveState().textContent).toContain('سطر النص الحر لا يُحفظ قبل كتابة تعليماته');
    expect(saves()).toHaveLength(0);
    await type(field(editor(), 'كما ستُطبع'), 'كوب مساءً');
    expect(willPrint()).toContain('كوب مساءً');
    await savedNow();
    expect(lineAt(1).textContent).toContain('نص حر');
    expect(lineAt(1).textContent).toContain('الحساسية: لم تُفحص تلقائيًا');
    expect(part('checks').textContent).toContain('دواء واحد: الفحص التلقائي هنا لا يكفي.');
  });

  it('to the clinic’s own drugs, once, and into the prescription', async () => {
    const { api } = await open(empty());
    const added = drug(EYE_DROPS.id.replace(/.$/, 'f'), {
      source: 'clinic',
      nameAr: 'مرهم زنك',
      form: 'ointment',
    });
    api.answers['/api/clinical/clinic-drugs'] = () =>
      errorAnswer(409, 'duplicate_drug', { drug: { ...added, state: 'archived' } });
    await search('مرهم زنك');
    await click(buttonNamed(document, 'أضف «مرهم زنك» إلى أدوية العيادة'));
    expect(field(dialog(), 'الاسم كما يُطبع').value).toBe('مرهم زنك');
    await click(buttonNamed(dialog(), 'أضف إلى العيادة والوصفة'));
    expect(dialog().textContent).toContain('مؤرشف');
    api.answers['/api/clinical/clinic-drugs'] = () =>
      json(200, { drug: added, version: 1, addedBy: null, updatedAt: at('10:46'), allowed: [] });
    await click(buttonNamed(dialog(), 'أضف إلى العيادة والوصفة'));
    await until(noDialog, 'the dialog to close');
    expect(lineAt(1).textContent).toContain('مرهم زنك');
    expect(lineAt(1).textContent).toContain('من أدوية العيادة');
    const sent = bodiesOf(api, '/clinical/clinic-drugs') as { commandId: string }[];
    expect(new Set(sent.map((b) => b.commandId)).size).toBe(1);
  });

  it('from the last prescription and a template: once each, and taken back in one press', async () => {
    const { api, saves } = await open(rxServer());
    await click(
      must(
        [...document.querySelectorAll('button')].find((b) => b.textContent.includes('آخر وصفة ·')),
        'last prescription',
      ),
    );
    expect(lineCount()).toBe(2);
    expect(one('[data-testid="undo-strip"]').textContent).toContain(
      'أُضيف دواء واحد من آخر وصفة، والموجود لم يتكرر',
    );
    expect(lineAt(2).textContent).toContain('منسوخ من');
    expect(page().textContent).toContain('راجع الجرعات قبل الإصدار');
    await click(buttonNamed(document, 'تراجع'));
    expect(lineCount()).toBe(1);
    await choose('قالب', 'التهاب بلعوم');
    expect(lineCount()).toBe(3);
    await savedNow();
    expect(saves().at(-1)?.usedTemplateId).toBeDefined();
    expect(api.calls).toContain(`GET ${LAST_API}`);
  });

  it('no more than fifteen: the field says what to do instead', async () => {
    const many = Array.from({ length: 15 }, (_, i) =>
      freeLineOf(i + 1, `مستحضر ${'أ'.repeat(i + 1)}`, 'مرة'),
    );
    await open(rxServer(prescription(many)));
    const input = inputOf('[data-testid="rx-drugs"] input');
    expect(input.disabled).toBe(true);
    expect(part('drugs').textContent).toContain('أنشئ وصفة ثانية');
  });
});

describe('a line', () => {
  it('is dosed in presses, says what will be printed, and counts the pieces', async () => {
    const { saves } = await open(empty());
    await search('ibu');
    await click(option('Ibuprofen'));
    await click(inEditor('حبة واحدة'));
    await click(inEditor('مرتان'));
    await click(inEditor('بعد الطعام'));
    await click(inEditor('5 أيام'));
    expect(willPrint()).toContain('ستُطبع هكذا');
    expect(willPrint()).toContain('حبة واحدة');
    expect(field(editor(), 'العدد (اختياري)').value).toBe('10');
    await click(inEditor('تم'));
    expect(editing()).toBe(false);
    await savedNow();
    expect(saves().at(-1)?.lines[0]).toMatchObject({
      dose: {
        amount: '1',
        frequency: { kind: 'perDay', value: 2 },
        timing: 'after',
        duration: { unit: 'day', count: 5 },
      },
      quantity: { value: null, computed: true },
    });
  });

  it('of one dose asks for no duration', async () => {
    const { saves } = await open(rxServer(prescription([line(1, IBUPROFEN)])));
    await click(buttonNamed(lineAt(1), 'عدّل Ibuprofen'));
    await click(inEditor('جرعة واحدة'));
    expect(hasButton(editor(), '5 أيام')).toBe(false);
    expect(willPrint()).toContain('ستُطبع هكذا');
    await savedNow();
    expect(saves().at(-1)?.lines[0]?.dose).toMatchObject({
      frequency: { kind: 'once', value: null },
      duration: null,
    });
  });

  it('moves, and is deleted with a way back', async () => {
    const { saves } = await open(
      rxServer(prescription([line(1, PARACETAMOL), line(2, IBUPROFEN)])),
    );
    await click(buttonNamed(lineAt(2), 'ارفع Ibuprofen'));
    expect(lineAt(1).textContent).toContain('Ibuprofen');
    await click(buttonNamed(lineAt(1), 'احذف Ibuprofen'));
    expect(lineCount()).toBe(1);
    await click(buttonNamed(document, 'تراجع'));
    expect(lineAt(1).textContent).toContain('Ibuprofen');
    await savedNow();
    expect(
      saves()
        .at(-1)
        ?.lines.map((l) => l.drug?.id),
    ).toEqual([IBUPROFEN.id, PARACETAMOL.id]);
  });

  it('keeps its dose as the usual one', async () => {
    const { api } = await open(rxServer(prescription([line(1, IBUPROFEN)])));
    const put = `/api/me/favourite-drugs/platform/${IBUPROFEN.id}`;
    api.answers[put] = () => json(200, { items: [] });
    await click(buttonNamed(lineAt(1), 'عدّل Ibuprofen'));
    await click(inEditor('احفظها كجرعتي المعتادة'));
    await until(() => hasButton(editor(), 'حُفظت جرعتي المعتادة'), 'the usual dose');
    expect(bodiesOf(api, put.slice(4))).toEqual([{ dose: dose() }]);
  });

  it('the same drug twice warns and stops nothing', async () => {
    await open(rxServer(prescription([line(1, PARACETAMOL), line(2, PARACETAMOL)])));
    expect(lineAt(2).textContent).toContain('الدواء نفسه مكرر في الوصفة');
    expect(part('checks').textContent).toContain('الدواء نفسه مكرر. لا يمنع الإصدار.');
  });

  it('kept as a template: the drugs alone, and a name taken said beside the field', async () => {
    const { api } = await open();
    await click(buttonNamed(document, 'احفظها قالبًا'));
    await click(buttonNamed(dialog(), 'احفظ القالب'));
    expect(dialog().textContent).toContain('اكتب اسم القالب');
    api.answers[TEMPLATES_API] = () => errorAnswer(409, 'name_taken', { existingName: 'حرارة' });
    await type(field(dialog(), 'اسم القالب'), 'حرارة');
    await click(buttonNamed(dialog(), 'احفظ القالب'));
    expect(dialog().textContent).toContain('لك قالب بهذا الاسم');
    const [sent] = bodiesOf(api, '/me/prescription-templates') as { lines: object[] }[];
    expect(Object.keys(sent?.lines[0] ?? {}).sort()).toEqual([
      'dose',
      'drug',
      'freeText',
      'note',
      'quantity',
    ]);
  });
});

describe('a drug that meets a recorded allergy', () => {
  const ACK = `${RX_API}/lines/${line(1, AMOXICILLIN).id}/acknowledgement`;
  const goOn = () => buttonNamed(lineAt(1), 'أقرّ وأكمل: حساسية مسجّلة: بنسلين (شديدة)');

  it('goes on only with a reason, which is kept with who and when', async () => {
    const server = await open(rxServer(prescription([line(1, AMOXICILLIN)])));
    server.api.answers[ACK] = (body) => {
      const { reason } = body as { reason: string };
      const acknowledgement = { reason, at: at('10:47') };
      return json(200, {
        line: line(1, AMOXICILLIN, { safety: { ...MATCH, acknowledgement } }),
        version: 3,
        updatedAt: at('10:47'),
      });
    };
    expect(part('checks').textContent).toContain('دواء واحد يحتاج قرارك بسبب الحساسية');
    expect(goOn().disabled).toBe(true);
    await click(buttonNamed(lineAt(1), 'لا بديل مناسب'));
    await click(goOn());
    await until(() => lineAt(1).textContent.includes('أُقِرَّ بالتنبيه'), 'the acknowledgement');
    expect(lineAt(1).textContent).toContain('لا بديل مناسب');
    expect(lineAt(1).textContent).toContain('10:47');
    // With what the doctor saw: the server refuses a reason given for another warning.
    const { historyItemId, revision } = PENICILLIN;
    const seen = { state: 'match', allergies: [{ historyItemId, revision }] };
    expect(server.api.bodies[ACK]).toEqual([{ expectVersion: 2, reason: 'لا بديل مناسب', seen }]);
    expect(part('checks').textContent).toContain('السطر 1: تنبيه حساسية أُقرَّ به');
    expect(buttonNamed(part('bar'), 'معاينة وإصدار').disabled).toBe(false);
  });

  it('is deleted in one press instead', async () => {
    await open(rxServer(prescription([line(1, AMOXICILLIN)])));
    await click(buttonNamed(lineAt(1), 'احذف الدواء: Amoxicillin'));
    expect(lineCount()).toBe(0);
  });

  it('a failed acknowledgement leaves the question', async () => {
    const server = await open(rxServer(prescription([line(1, AMOXICILLIN)])));
    server.api.answers[ACK] = () => errorAnswer(500, 'internal_error');
    await click(buttonNamed(lineAt(1), 'لا بديل مناسب'));
    await click(goOn());
    await flush(60);
    expect(document.body.textContent).toContain('لم يُحفظ إقرارك');
    expect(goOn().disabled).toBe(false);
  });
});

describe('what was not compared is said', () => {
  it('when the chart says nothing of allergies: never that there is none', async () => {
    const shown = prescription([
      line(1, PARACETAMOL, { safety: unchecked('allergy_not_recorded') }),
    ]);
    const safety = { ...shown.safety, allergyState: 'not_recorded' as const };
    await open(rxServer({ ...shown, safety }, { alerts: [] }));
    expect(part('checks').textContent).toContain('هذا لا يعني أنه لا حساسية لديها');
    expect(hasButton(document, 'سجّل الحساسية الآن')).toBe(true);
    expect(lineAt(1).textContent).toContain('الحساسية: لم تُفحص تلقائيًا');
  });

  it('when an agent is of no list, by its name', async () => {
    const shown = prescription([line(1, PARACETAMOL, { safety: unchecked('unknown_agent') })]);
    const safety = { ...shown.safety, agentsUnknown: ['بنسلين'] };
    await open(rxServer({ ...shown, safety }));
    const checks = part('checks').textContent;
    expect(checks).toContain('حساسية «بنسلين»: لم يتعرّف شفاء على كل كلماتها');
    expect(checks).toContain('الفحص التلقائي هنا لا يكفي. تلزم المقارنة يدويًا مع حساسية بنسلين.');
    expect(checks).not.toContain('لا تطابق');
  });

  it('when the list is hidden: names only, and why', async () => {
    const shown = prescription([line(1, PARACETAMOL, { safety: unchecked('list_hidden') })]);
    const server = rxServer(shown);
    server.api.answers[START_API] = () =>
      json(200, start({ listState: { state: 'hidden', version: null } }));
    await open(server);
    expect(page().textContent).toContain('قائمة أدوية شفاء غير مفعّلة بعد');
    expect(lineAt(1).textContent).toContain('الحساسية: قورن الاسم فقط');
  });
});

describe('the advice', () => {
  it('is typed or copied from the visit, once', async () => {
    const server = rxServer();
    const sections = rxVisit().sections.map((s) =>
      s.linkId === 'follow_up_advice' ? { ...s, text: 'سوائل دافئة وراحة.' } : s,
    );
    server.api.answers[VISIT_API] = () => json(200, rxVisit({ sections }));
    await open(server);
    const copy = buttonNamed(part('advice'), 'انسخ «نصائح المتابعة» من الزيارة');
    await click(copy);
    expect(field(part('advice'), ADVICE).value).toBe('سوائل دافئة وراحة.');
    await click(copy);
    expect(document.body.textContent).toContain('نصائح الزيارة موجودة هنا');
    await savedNow();
    expect(server.saves().at(-1)?.advice).toBe('سوائل دافئة وراحة.');
  });
});
