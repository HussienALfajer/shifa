// A prescription's draft on the screen (slice A-08-06; the screen contract's «الوصفة»): its lines as
// they are typed, what of them the server takes, and how two versions of it are put side by side
// and joined. Pure: no React, no request. The allergy check is never done here: it is the server's
// word about a line, shown only for a line the server has seen.
import type { Schemas } from '@shifa/api-client-ts';
import {
  instructionOf,
  isCountable,
  missingParts,
  quantityOf,
} from '@shifa/clinical-templates/instruction';
import { PRESCRIPTION_RULES } from '@shifa/contracts';
import { foldArabic } from '@shifa/ui';

export type Prescription = Schemas['Prescription'];
export type ServerLine = Schemas['PrescriptionLine'];
export type LineContent = Schemas['RxLineContent'];
export type LineInput = Schemas['RxLineInput'];
export type LineSafety = Schemas['LineSafety'];
export type Drug = Schemas['Drug'];
export type DrugForm = Drug['form'];
export type Dose = Schemas['Dose'];
export type DoseUnit = NonNullable<Dose['unit']>;
export type SaveRequest = Schemas['SavePrescriptionRequest'];

/** What the doctor should look at again: a line copied from `date`, or one that differed. */
export type LineMark = { kind: 'copied'; date: string } | { kind: 'merged' };

/** One of `drug` and `free`. */
export interface DraftLine {
  /** Made here, kept by the server: what was acknowledged stays with the line. */
  id: string;
  drug: Drug | null;
  free: { name: string; instruction: string } | null;
  /** Null for free text only. */
  dose: Dose | null;
  /** `computed`: from the dose, whatever it becomes; null: no number asked for. */
  quantity: { value: number | null; computed: boolean } | null;
  note: string;
  mark: LineMark | null;
}

export interface DraftContent {
  lines: readonly DraftLine[];
  advice: string;
}

export const newId = () => crypto.randomUUID();

/** The units a form is dosed in, the usual one first; more than one is the doctor's to choose. */
const UNITS: Readonly<Record<DrugForm, readonly [DoseUnit, ...DoseUnit[]]>> = {
  tablet: ['tablet'],
  chewable: ['tablet'],
  effervescent: ['tablet'],
  capsule: ['capsule'],
  syrup: ['ml'],
  suspension: ['ml'],
  oral_drops: ['drop'],
  sachet: ['sachet'],
  lozenge: ['tablet'],
  mouthwash: ['ml'],
  oral_gel: ['application'],
  sublingual: ['tablet'],
  cream: ['application'],
  ointment: ['application'],
  gel: ['application'],
  lotion: ['application'],
  solution: ['application', 'ml', 'drop'],
  shampoo: ['application', 'ml'],
  powder: ['application', 'sachet'],
  patch: ['application'],
  eye_drops: ['drop'],
  eye_ointment: ['application'],
  ear_drops: ['drop'],
  nasal_drops: ['drop'],
  nasal_spray: ['spray'],
  inhaler: ['puff'],
  nebuliser: ['ml'],
  suppository: ['suppository'],
  enema: ['ml'],
  vaginal_tablet: ['tablet'],
  vaginal_cream: ['application'],
  injection: ['injection', 'ml', 'iu', 'mg'],
  other: ['tablet', 'ml', 'drop', 'application', 'puff', 'injection', 'iu', 'mg'],
};
/** A solution that is drunk is measured. */
const ORAL_SOLUTION = ['ml', 'drop'] as const;

export const unitsOf = ({ form, route }: Pick<Drug, 'form' | 'route'>): readonly DoseUnit[] =>
  form === 'solution' && route === 'oral' ? ORAL_SOLUTION : UNITS[form];

export const emptyDose = (drug: Drug): Dose => ({
  amount: null,
  unit: unitsOf(drug)[0] ?? null,
  frequency: null,
  asNeeded: false,
  timing: 'none',
  duration: null,
});

const pieces = (dose: Dose): DraftLine['quantity'] =>
  isCountable(dose.unit) ? { value: null, computed: true } : null;

/** A drug as it is added: with one's usual dose, or every field open. Never a guessed dose. */
export function drugLine(drug: Drug, usual: Dose | null = null): DraftLine {
  const dose = usual === null ? emptyDose(drug) : { ...usual, unit: usual.unit ?? null };
  return { id: newId(), drug, free: null, dose, quantity: pieces(dose), note: '', mark: null };
}

export const freeLine = (name: string): DraftLine => ({
  id: newId(),
  drug: null,
  free: { name: oneLine(name).trim().slice(0, PRESCRIPTION_RULES.freeNameMax), instruction: '' },
  dose: null,
  quantity: null,
  note: '',
  mark: null,
});

/** The fields printed on one line take no line break. */
export const oneLine = (text: string) => text.replace(/\p{Cc}+/gu, ' ');

const draftOf = (line: LineContent, id: string, mark: LineMark | null): DraftLine => ({
  id,
  drug: line.drug,
  free: line.freeText,
  dose: line.dose,
  // A number that was counted is counted again.
  quantity:
    line.quantity === null
      ? null
      : line.quantity.computed
        ? { value: null, computed: true }
        : line.quantity,
  note: line.note ?? '',
  mark,
});

/** A line of a template or a bundle, to be written here (A-08-07). */
export const lineOf = (line: LineContent): DraftLine => draftOf(line, newId(), null);

/** The server's lines, each keeping the mark it has on this screen. */
export function draftOfServer(
  server: Pick<Prescription, 'lines' | 'advice'>,
  marks: ReadonlyMap<string, LineMark | null> = new Map(),
): DraftContent {
  return {
    lines: server.lines.map((l) => draftOf(l, l.id, marks.get(l.id) ?? null)),
    advice: server.advice ?? '',
  };
}

/** Each drug as the lists have it now: a copied line, or one edited or withdrawn since, says it so. */
export function withDrugsOf(content: DraftContent, { lines }: Prescription): DraftContent {
  const now = new Map(lines.map((l) => [l.id, l.drug]));
  return {
    ...content,
    lines: content.lines.map((line) => {
      const drug = now.get(line.id) ?? null;
      const same = drug?.id === line.drug?.id && drug?.source === line.drug?.source;
      return drug !== null && same ? { ...line, drug } : line;
    }),
  };
}

/** A new dose; the number of pieces follows it unless the doctor typed one. */
export function withDose(line: DraftLine, dose: Dose): DraftLine {
  if (!isCountable(dose.unit)) return { ...line, dose, quantity: null };
  // Another unit counts something else: a number typed for the last one says nothing now.
  const again = line.dose !== null && line.dose.unit !== dose.unit;
  return { ...line, dose, quantity: again ? { value: null, computed: true } : line.quantity };
}

/** What the server takes of a line; null while it takes nothing (free text without words). */
export function inputOf(line: DraftLine): LineInput | null {
  const note = oneLine(line.note).trim();
  const said = { id: line.id, note: note === '' ? null : note };
  if (line.free !== null) {
    const instruction = oneLine(line.free.instruction).trim();
    if (instruction === '') return null;
    const freeText = { name: line.free.name, instruction };
    return { ...said, drug: null, freeText, dose: null, quantity: null };
  }
  if (line.drug === null) return null;
  const { source, id } = line.drug;
  return {
    ...said,
    drug: { source, id },
    freeText: null,
    dose: line.dose,
    quantity: line.quantity?.computed === true ? { value: null, computed: true } : line.quantity,
  };
}

export type SavedPart = Pick<SaveRequest, 'lines' | 'advice'>;

export function savedPart({ lines, advice }: DraftContent): SavedPart {
  const said = advice.trim();
  return {
    lines: lines.flatMap((l) => inputOf(l) ?? []),
    advice: said === '' ? null : said,
  };
}

/** Two contents with one key say the same to the server. */
export function keyOf(content: DraftContent): string {
  const { lines, advice } = savedPart(content);
  return JSON.stringify([lines.map((l) => [l.id, saidOf(l)]), advice]);
}
const saidOf = ({ drug, freeText, dose, quantity, note }: LineInput) => [
  drug && [drug.source, drug.id],
  freeText && [freeText.name, freeText.instruction],
  dose && [
    dose.amount === null ? null : Number(dose.amount),
    dose.unit,
    dose.frequency && [dose.frequency.kind, dose.frequency.value],
    dose.asNeeded,
    dose.timing,
    dose.duration && [dose.duration.unit, dose.duration.count],
  ],
  quantity && [quantity.computed ? null : quantity.value, quantity.computed],
  note,
];

// ---- What a line says ----

/** As printed: the Latin name where there is one. */
export const nameOf = ({ drug, free }: Pick<DraftLine, 'drug' | 'free'>): string =>
  free?.name ?? drug?.nameLatin ?? drug?.nameAr ?? '';

/** «Paracetamol 500 mg», on its own from left to right inside an Arabic sentence. */
export const drugWords = ({ nameLatin, nameAr, strength }: Drug): string => {
  if (nameLatin !== null) return isolated([nameLatin, strength ?? ''].join(' ').trim());
  return [nameAr ?? '', strength === null ? '' : isolated(strength)].join(' ').trim();
};
export const isolated = (latin: string) => `\u2066${latin}\u2069`;

export const instructionWords = (line: DraftLine): string =>
  line.free?.instruction.trim() ??
  (line.dose === null ? '' : instructionOf(line.dose, line.drug?.form));

export type MissingPart = 'amount' | 'frequency' | 'duration' | 'instruction';

/** What it lacks before it can be issued. */
export function missingOf(line: DraftLine): MissingPart[] {
  if (line.free !== null) return line.free.instruction.trim() === '' ? ['instruction'] : [];
  return line.dose === null ? [] : missingParts(line.dose, line.drug?.form);
}

/** The number of pieces the line prints; null for none. */
export function piecesOf({ dose, quantity }: DraftLine): number | null {
  if (quantity === null) return null;
  return quantity.computed ? (dose === null ? null : quantityOf(dose)) : quantity.value;
}

const namesOf = ({ drug, free }: Pick<LineContent, 'drug'> & { free: DraftLine['free'] }) =>
  [drug?.nameLatin, drug?.nameAr, free?.name].flatMap((n) =>
    n === undefined || n === null ? [] : [foldArabic(n.trim()).toLowerCase()],
  );

/** The lines whose medicine is on another line too, whatever its strength. */
export function duplicatesOf(lines: readonly DraftLine[]): ReadonlySet<string> {
  const names = lines.map(namesOf);
  return new Set(
    lines.flatMap((line, i) =>
      names.some((other, j) => i !== j && other.some((n) => names[i]?.includes(n) === true))
        ? [line.id]
        : [],
    ),
  );
}

/** The same drug of the same list and strength, or the same free text. */
export const isSameDrug = (
  a: Pick<DraftLine, 'drug' | 'free'>,
  b: Pick<DraftLine, 'drug' | 'free'>,
): boolean => {
  if (a.drug !== null && b.drug !== null)
    return a.drug.source === b.drug.source && a.drug.id === b.drug.id;
  if (a.free === null || b.free === null) return false;
  return foldArabic(a.free.name.trim()) === foldArabic(b.free.name.trim());
};

export interface Added {
  lines: readonly DraftLine[];
  /** How many joined. */
  count: number;
  /** Why the others did not: already here, or no room. */
  left: 'none' | 'here' | 'room';
}

/** Lines of a template or an earlier prescription after those here; none twice, none past the limit. */
export function withCopied(
  lines: readonly DraftLine[],
  copied: readonly LineContent[],
  mark: LineMark | null,
): Added {
  const next = [...lines];
  let left: Added['left'] = 'none';
  for (const content of copied) {
    const line = draftOf(content, newId(), mark);
    if (lines.some((l) => isSameDrug(l, line))) {
      if (left === 'none') left = 'here';
    } else if (next.length >= PRESCRIPTION_RULES.linesMax) left = 'room';
    else next.push(line);
  }
  return { lines: next, count: next.length - lines.length, left };
}

// ---- Two versions of one draft ----

export type Difference = 'same' | 'differs' | 'only';

/** What a line says to the server, as text; null while it says nothing. */
export const contentKey = (line: DraftLine) => {
  const input = inputOf(line);
  return input === null ? null : JSON.stringify(saidOf(input));
};

/** Each line of the one side with the other side's line of the same drug, each used once. */
function pairs(mine: readonly DraftLine[], theirs: readonly DraftLine[]) {
  const free = new Set(theirs);
  const take = (match: (l: DraftLine) => boolean) => {
    const found = [...free].find(match);
    if (found) free.delete(found);
    return found ?? null;
  };
  const byId = new Map(mine.map((m) => [m, take((l) => l.id === m.id)]));
  const paired = mine.map((m) => ({
    mine: m,
    theirs: byId.get(m) ?? take((l) => isSameDrug(l, m)),
  }));
  return { paired, onlyTheirs: theirs.filter((l) => free.has(l)) };
}

export interface Side {
  lines: { line: DraftLine; difference: Difference }[];
  advice: string;
  adviceDiffers: boolean;
}

export function compare(mine: DraftContent, theirs: DraftContent): { mine: Side; theirs: Side } {
  const of = (a: DraftContent, b: DraftContent): Side => ({
    lines: pairs(a.lines, b.lines).paired.map(({ mine: line, theirs: other }) => ({
      line,
      difference:
        other === null ? 'only' : contentKey(line) === contentKey(other) ? 'same' : 'differs',
    })),
    advice: a.advice.trim(),
    adviceDiffers: a.advice.trim() !== b.advice.trim(),
  });
  return { mine: of(mine, theirs), theirs: of(theirs, mine) };
}

/** Every drug of both: where one differs mine stays, marked to be looked at again. */
export function merged(mine: DraftContent, theirs: DraftContent): DraftContent {
  const { paired, onlyTheirs } = pairs(mine.lines, theirs.lines);
  const lines = paired.map(
    ({ mine: line, theirs: other }): DraftLine =>
      other === null || contentKey(line) === contentKey(other)
        ? line
        : { ...line, mark: { kind: 'merged' } },
  );
  const [a, b] = [mine.advice.trim(), theirs.advice.trim()];
  const both = a === '' || b.includes(a) ? b : a.includes(b) ? a : `${a}\n${b}`;
  return {
    lines: [...lines, ...onlyTheirs],
    advice: both.length <= PRESCRIPTION_RULES.adviceMax ? both : a,
  };
}
