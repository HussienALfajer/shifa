// Slice A-08-06's contract check (the screen contract's row «الوصفة»): every answer the page tests
// use parses with the contract's own schema, and every form and dose unit the contract can send
// has its word on the screen and a unit to be dosed in.
import { DRUG_GROUPS_2026_1 } from '@shifa/clinical-templates/drug-groups';
import {
  CancelledDocument,
  DocumentView,
  DoseUnit,
  DrugForm,
  DrugStart,
  LastPrescription,
  MyRxTemplate,
  PrescriptionPage,
  PrescriptionPreview,
  PrintedDocument,
  ReportKind,
  ReportPage,
  SavePrescriptionRequest,
  Visit,
} from '@shifa/contracts';
import { describe, expect, it } from 'vitest';
import { drugLine, freeLine, savedPart, unitsOf } from '../src/clinical/prescription/model.ts';
import { FORM_WORD, UNIT_WORD } from '../src/clinical/prescription/text.ts';
import { CANCELLED, documentRow, documentView, preview, printed } from './a08-documents-support.ts';
import {
  AMOXICILLIN,
  draftRow,
  EYE_DROPS,
  freeLineOf,
  issued,
  LAST,
  LIST,
  line,
  prescription,
  RX_ID,
  rxPage,
  rxVisit,
  SORE_THROAT,
  start,
} from './a08-prescription-support.ts';
import { REPORT_HEAD, report, reportRead } from './a08-reports-support.ts';

const parses = (schema: { parse: (v: unknown) => unknown }, value: unknown) => {
  expect(() => schema.parse(value)).not.toThrow();
};

describe('the answers parse with the contracts', () => {
  it('a draft with a drug that meets an allergy, one of no group, and free text', () => {
    const lines = [
      line(1, AMOXICILLIN),
      line(2, EYE_DROPS),
      freeLineOf(3, 'شاي بابونج', 'كوب مساءً'),
    ];
    parses(PrescriptionPage, rxPage(prescription(lines)));
    parses(PrescriptionPage, rxPage(prescription([]), { lastWeight: null }));
  });

  it('the favourites, the last prescription and a template', () => {
    parses(DrugStart, start());
    parses(LastPrescription, LAST);
    parses(MyRxTemplate, SORE_THROAT);
  });

  it('a visit with a draft and an issued prescription', () => {
    parses(Visit, rxVisit({ prescriptions: [draftRow(), documentRow(issued())] }));
  });

  it('the preview, an issued document, one cancelled with its replacement, and a print', () => {
    parses(PrescriptionPreview, preview());
    parses(DocumentView, documentView());
    parses(DocumentView, documentView(CANCELLED));
    parses(CancelledDocument, { document: CANCELLED, draftId: RX_ID });
    parses(PrintedDocument, printed());
  });

  it('a report’s draft of each kind, begun and written', () => {
    for (const kind of ReportKind.options) parses(ReportPage, reportRead(report(kind)));
    const said = { leave_start: '2026-12-01', leave_days: '3' };
    parses(ReportPage, reportRead(report('sick_leave', said)));
    parses(ReportPage, reportRead(report('referral', { allergies: 'لا شيء' })));
    parses(DocumentView, documentView(REPORT_HEAD('sick_leave')));
  });
});

describe('what the screen sends', () => {
  it('is what the contract takes, open doses and all', () => {
    const free = freeLine('شاي بابونج');
    const content = {
      lines: [drugLine(AMOXICILLIN), { ...free, free: { name: 'شاي', instruction: 'كوب مساءً' } }],
      advice: ' سوائل \n وراحة ',
    };
    parses(SavePrescriptionRequest, {
      commandId: RX_ID,
      deviceTime: '2026-12-03T07:40:00.000Z',
      expectVersion: 2,
      ...savedPart(content),
    });
  });
});

describe('every key of the contract', () => {
  it('has a word', () => {
    expect(Object.keys(FORM_WORD).sort()).toEqual([...DrugForm.options].sort());
    expect(Object.keys(UNIT_WORD).sort()).toEqual([...DoseUnit.options].sort());
  });

  it('has a unit to be dosed in', () => {
    for (const form of DrugForm.options)
      expect(unitsOf({ form, route: 'oral' }).length).toBeGreaterThan(0);
  });

  it('names a group the templates know', () => {
    const keys = DRUG_GROUPS_2026_1.map((g) => g.key);
    for (const { group } of LIST) if (group !== null) expect(keys).toContain(group);
  });
});
