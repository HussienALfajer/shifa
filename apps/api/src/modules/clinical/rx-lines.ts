// What a prescription's line says (spec A-08 criteria 5–7, 39, 42; slice A-08-03), the same for a
// draft's rows, a template and what is issued: the drug by its id, looked up as it is now, the dose
// with its Arabic line composed by `@shifa/clinical-templates/instruction`, and the quantity counted
// from it. Lines are the patient's record: never in audit data, logs or errors.
import { instructionOf, isCountable, quantityOf } from '@shifa/clinical-templates/instruction';
import {
  type Dose,
  type Drug,
  type DrugRef,
  type RxLineContent,
  type RxTemplateLineInput,
  type ValidationIssue,
} from '@shifa/contracts';
import { type clinicalDocument, clinicDrug, type prescriptionLine, type Tx } from '@shifa/db';
import { inArray } from 'drizzle-orm';
import { z } from 'zod';
import { RequestValidationError } from '../../platform/contract/index.ts';
import { drugById, versionsGiven } from '../clinical-lists/index.ts';
import { squashed } from './diagnosis-list.ts';
import { clinicView, type DrugLists, platformDrugOf, platformDrugs } from './drug-list.ts';

export type LineRow = typeof prescriptionLine.$inferSelect;
/** A line as it is sent and kept in a template: a drug named by its id, or free text. */
export type LineSaid = RxTemplateLineInput;

const OPEN: Dose = {
  amount: null,
  unit: null,
  frequency: null,
  asNeeded: false,
  timing: null,
  duration: null,
};

// ---- Drugs by their ids ----

export interface DrugBook {
  /** The drug as it is today; null for one the clinic was never given, or that is another's. */
  readonly of: (ref: DrugRef) => Drug | null;
}

const refsOf = (lines: readonly LineSaid[]) => lines.flatMap((l) => l.drug ?? []);

/** The drugs these lines name, archived and withdrawn ones too. */
export async function drugBook(
  tx: Tx,
  lists: DrugLists,
  lines: readonly LineSaid[],
): Promise<DrugBook> {
  const refs = refsOf(lines);
  const ids = refs.filter((r) => r.source === 'clinic').map((r) => r.id);
  const own =
    ids.length === 0 ? [] : await tx.select().from(clinicDrug).where(inArray(clinicDrug.id, ids));
  const clinic = new Map(own.map((row) => [row.id, clinicView(row)]));
  const named = refs.some((r) => r.source === 'platform');
  const platform = named ? await platformDrugs(tx, lists) : { live: null, newest: null };
  const versions = named ? await versionsGiven(tx, 'drugs') : new Set<string>();
  const given = lists.filter((l) => versions.has(l.version));
  return {
    of: ({ source, id }) => {
      if (source === 'clinic') return clinic.get(id) ?? null;
      return drugById(given, id) ? platformDrugOf(lists, platform, id) : null;
    },
  };
}

/** The printed name and strength in one, as «الأدوية الحالية» names it. */
export function drugTitle({
  nameLatin,
  nameAr,
  strength,
}: Pick<Drug, 'nameLatin' | 'nameAr' | 'strength'>): string {
  return [nameLatin ?? nameAr ?? '', strength].filter((p) => p !== null).join(' ');
}

/** Of a frozen page, its drugs' names alone: a list of documents never fails for the rest of one. */
const Named = z.object({
  content: z.object({
    lines: z.array(
      z.object({
        drug: z
          .object({
            nameLatin: z.string().nullable(),
            nameAr: z.string().nullable(),
            strength: z.string().nullable(),
          })
          .nullable(),
        freeText: z.object({ name: z.string() }).nullable(),
      }),
    ),
  }),
});

/** What an issued prescription names, from what was frozen; none for another kind of document. */
export function drugsIn({
  kind,
  content,
}: Pick<typeof clinicalDocument.$inferSelect, 'kind' | 'content'>): string[] {
  if (kind !== 'prescription') return [];
  const lines = Named.safeParse(content).data?.content.lines ?? [];
  return lines.map(({ drug, freeText }) =>
    drug === null ? (freeText?.name ?? '') : drugTitle(drug),
  );
}

// ---- Lines ----

/** The quantity a line has: counted from its dose, or typed. */
function quantityIn({ dose, quantity }: LineSaid): RxLineContent['quantity'] {
  if (quantity === null) return null;
  return quantity.computed ? { value: quantityOf(dose ?? OPEN), computed: true } : quantity;
}

/** The line with its drug, its Arabic instruction and its quantity. */
export function contentOf(book: DrugBook, said: LineSaid): RxLineContent {
  const { drug: ref, freeText, note } = said;
  if (ref === null) {
    const instruction = freeText?.instruction ?? '';
    return { drug: null, freeText, dose: null, quantity: null, note, instruction };
  }
  const drug = book.of(ref);
  if (!drug) throw new Error('a stored line of a drug the clinic does not have');
  const dose = said.dose ?? OPEN;
  const instruction = instructionOf(dose, drug.form);
  return { drug, freeText: null, dose, quantity: quantityIn(said), note, instruction };
}

/**
 * 400 for a drug clinics were never given, or a number typed for what is not counted; `at`: where
 * the lines are in the request.
 */
export function assertLines(book: DrugBook, lines: readonly LineSaid[], at = 'body.lines'): void {
  const issues = lines.flatMap(({ drug, dose, quantity }, i): ValidationIssue[] => {
    const path = `${at}.${String(i)}`;
    if (drug !== null && !book.of(drug)) {
      return [{ path: `${path}.drug`, code: 'custom', reason: 'unknown_drug' }];
    }
    const unit = dose?.unit ?? null;
    // With the unit still open the number waits for it.
    if (quantity === null || quantity.computed || unit === null || isCountable(unit)) return [];
    return [{ path: `${path}.quantity`, code: 'custom', reason: 'not_countable' }];
  });
  if (issues.length > 0) throw new RequestValidationError(issues);
}

/** The names a line's medicine goes by, folded: two lines sharing one are the same medicine. */
function medicineOf({ drug, freeText }: RxLineContent): string[] {
  const names = drug ? [drug.nameLatin, drug.nameAr] : [freeText?.name ?? null];
  return names.filter((n) => n !== null).map(squashed);
}

/** Which lines name a medicine another line has too, in whatever strength or form (criterion 16). */
export function duplicatesIn(lines: readonly RxLineContent[]): boolean[] {
  const names = lines.map(medicineOf);
  return names.map((own, i) =>
    names.some((other, j) => i !== j && own.some((n) => other.includes(n))),
  );
}

// ---- Rows ----

/** «1.500» of the column is «1.5». */
const decimal = (text: string) => (text.includes('.') ? text.replace(/\.?0+$/u, '') : text);

function doseOf(row: LineRow): Dose {
  const { amount, unit, frequency, frequencyValue, asNeeded, timing } = row;
  return {
    amount: amount === null ? null : decimal(amount),
    unit,
    frequency: frequency === null ? null : { kind: frequency, value: frequencyValue },
    asNeeded,
    timing,
    duration:
      row.durationUnit === null ? null : { unit: row.durationUnit, count: row.durationCount },
  };
}

export function saidOf(row: LineRow): LineSaid {
  const { drugId, clinicDrugId, freeName, freeInstruction, quantity, quantityComputed, note } = row;
  if (freeName !== null) {
    const freeText = { name: freeName, instruction: freeInstruction ?? '' };
    return { drug: null, freeText, dose: null, quantity: null, note };
  }
  return {
    drug:
      clinicDrugId === null
        ? { source: 'platform', id: drugId ?? '' }
        : { source: 'clinic', id: clinicDrugId },
    freeText: null,
    dose: doseOf(row),
    quantity:
      quantity === null && !quantityComputed
        ? null
        : { value: quantity, computed: quantityComputed },
    note,
  };
}

/** The columns of a line, but for its place and its acknowledgement. */
export function columnsOf(said: LineSaid) {
  const { drug, freeText, note } = said;
  const dose = said.dose ?? OPEN;
  const quantity = quantityIn(said);
  return {
    drugId: drug?.source === 'platform' ? drug.id : null,
    clinicDrugId: drug?.source === 'clinic' ? drug.id : null,
    freeName: freeText?.name ?? null,
    freeInstruction: freeText?.instruction ?? null,
    amount: dose.amount,
    unit: dose.unit,
    frequency: dose.frequency?.kind ?? null,
    frequencyValue: dose.frequency?.value ?? null,
    asNeeded: dose.asNeeded,
    timing: dose.timing,
    durationUnit: dose.duration?.unit ?? null,
    durationCount: dose.duration?.count ?? null,
    quantity: quantity?.value ?? null,
    quantityComputed: quantity?.computed ?? false,
    note,
  };
}

/** Whether two rows name the same drug or the same free text. */
export const sameMedicine = (
  a: Pick<LineRow, 'drugId' | 'clinicDrugId' | 'freeName'>,
  b: Pick<LineRow, 'drugId' | 'clinicDrugId' | 'freeName'>,
): boolean =>
  a.drugId === b.drugId && a.clinicDrugId === b.clinicDrugId && a.freeName === b.freeName;
