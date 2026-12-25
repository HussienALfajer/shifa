// «التاريخ المرضي» as its cards and editors see it (slice A-07-13; `A07History`; spec A-07 criteria
// 14, 49), pure: which types share a card, how an item reads, what an editor holds, what is wrong
// with it, and what of it is sent. The server checks everything again.
import type { Schemas } from '@shifa/api-client-ts';
import { HISTORY_RULES } from '@shifa/contracts';
import type { ClinicalKey } from '@shifa/i18n';
import { fullDate } from '../../appointments/time.ts';
import { nameOf } from '../diagnosis/model.ts';
import { type ClinicalText, SEVERITY_WORD } from '../text.ts';

export type HistoryItem = Schemas['HistoryItem'];
export type HistoryRevision = Schemas['HistoryRevision'];
export type HistoryType = HistoryItem['type'];
type NamedDiagnosis = Schemas['NamedDiagnosis'];
type ListDisease = NonNullable<NamedDiagnosis['list']>;
type Severity = NonNullable<HistoryItem['severity']>;

export interface HistoryCard {
  id: 'allergy' | 'chronic' | 'medication' | 'surgery' | 'notes' | 'pregnancy';
  /** The first is a new item's type; the editor offers the others. */
  types: readonly [HistoryType, ...HistoryType[]];
  title: ClinicalKey;
  caption: ClinicalKey;
  none: ClinicalKey;
  add: ClinicalKey;
}

export const CARDS: readonly HistoryCard[] = [
  {
    id: 'allergy',
    types: ['allergy'],
    title: 'allergies',
    caption: 'historyAllergyText',
    none: 'historyAllergyNone',
    add: 'historyAllergyAdd',
  },
  {
    id: 'chronic',
    types: ['chronic'],
    title: 'historyChronic',
    caption: 'historyChronicText',
    none: 'historyChronicNone',
    add: 'historyChronicAdd',
  },
  {
    id: 'medication',
    types: ['medication'],
    title: 'chartMedications',
    caption: 'historyMedicationText',
    none: 'historyMedicationNone',
    add: 'historyMedicationAdd',
  },
  {
    id: 'surgery',
    types: ['surgery'],
    title: 'historySurgery',
    caption: 'historySurgeryText',
    none: 'historySurgeryNone',
    add: 'historySurgeryAdd',
  },
  {
    id: 'notes',
    // A blood group is what the patient said in the app: read, confirmed and ended, not typed here.
    types: ['family', 'social', 'blood_group'],
    title: 'historyNotes',
    caption: 'historyNotesText',
    none: 'historyNotesNone',
    add: 'historyNotesAdd',
  },
  {
    id: 'pregnancy',
    types: ['pregnancy'],
    title: 'historyPregnancy',
    caption: 'historyPregnancyText',
    none: 'historyPregnancyNone',
    add: 'historyPregnancyAdd',
  },
];

/**
 * Whether «تنبيه» changes anything: allergies, chronic diseases, anticoagulants and a pregnancy
 * are chips by themselves (criterion 15).
 */
export const flagMatters = (
  item: Pick<HistoryItem, 'type'> & { anticoagulant: boolean | null },
): boolean =>
  item.type === 'medication'
    ? item.anticoagulant !== true
    : item.type === 'surgery' || item.type === 'family' || item.type === 'social';

type Said = Pick<
  HistoryItem,
  | 'agent'
  | 'reaction'
  | 'severity'
  | 'disease'
  | 'sinceYear'
  | 'name'
  | 'dose'
  | 'anticoagulant'
  | 'year'
  | 'text'
  | 'expectedDate'
>;

/** What an item is, and the rest of what it says. */
export function readItem(
  text: ClinicalText,
  type: HistoryType,
  item: Said,
): { name: string; detail: string[] } {
  const some = (...parts: (string | null)[]) => parts.filter((p): p is string => p !== null);
  switch (type) {
    case 'allergy':
      return {
        name: item.agent ?? '',
        detail: some(item.severity && text(SEVERITY_WORD[item.severity]), item.reaction),
      };
    case 'chronic':
      return {
        name: item.disease ? nameOf(item.disease) : '',
        detail: some(
          item.disease?.list?.code ?? null,
          item.sinceYear === null ? null : text('since', { year: String(item.sinceYear) }),
        ),
      };
    case 'medication':
      return {
        name: item.name ?? '',
        detail: some(item.dose, item.anticoagulant === true ? text('anticoagulant') : null),
      };
    case 'surgery':
      return { name: item.name ?? '', detail: some(item.year === null ? null : String(item.year)) };
    case 'pregnancy':
      return {
        name: text('historyPregnant'),
        detail: some(
          item.expectedDate && text('expectedDate', { date: fullDate(item.expectedDate) }),
        ),
      };
    case 'blood_group':
      return { name: text('historyBloodGroup', { group: item.text ?? '' }), detail: [] };
    case 'family':
    case 'social':
      return { name: item.text ?? '', detail: [] };
  }
}

/** What an editor holds: text as typed, whatever the type. */
export interface HistoryForm {
  type: HistoryType;
  /** The agent, the disease, the medicine, the operation or the note. */
  main: string;
  reaction: string;
  severity: Severity | null;
  /** Chosen from the curated list; null for a disease typed. */
  listed: ListDisease | null;
  /** «منذ سنة» of a disease, the year of an operation. */
  year: string;
  dose: string;
  anticoagulant: boolean;
  expectedDate: string | null;
  flagged: boolean;
}

export const emptyForm = (type: HistoryType): HistoryForm => ({
  type,
  main: '',
  reaction: '',
  severity: null,
  listed: null,
  year: '',
  dose: '',
  anticoagulant: false,
  expectedDate: null,
  flagged: false,
});

export function formOfItem(item: HistoryItem): HistoryForm {
  const year = item.type === 'chronic' ? item.sinceYear : item.year;
  return {
    type: item.type,
    main:
      item.agent ?? (item.disease ? nameOf(item.disease) : null) ?? item.name ?? item.text ?? '',
    reaction: item.reaction ?? '',
    severity: item.severity,
    listed: item.disease?.list ?? null,
    year: year === null ? '' : String(year),
    dose: item.dose ?? '',
    anticoagulant: item.anticoagulant === true,
    expectedDate: item.expectedDate,
    flagged: item.flagged,
  };
}

export type FormField = 'main' | 'year' | 'expectedDate';
export type FormErrors = Partial<Record<FormField, ClinicalKey>>;

const MISSING: Readonly<Record<HistoryType, ClinicalKey>> = {
  allergy: 'historyAgentMissing',
  chronic: 'historyDiseaseMissing',
  medication: 'historyMedicineMissing',
  surgery: 'historyOperationMissing',
  family: 'historyNoteMissing',
  social: 'historyNoteMissing',
  blood_group: 'historyNoteMissing',
  pregnancy: 'historyExpectedMissing',
};

/** What stops the form from being sent. `before`: the item being changed, as it was opened. */
export function problemsOf(
  form: HistoryForm,
  today: string,
  before: HistoryForm | null,
): FormErrors {
  if (form.type === 'pregnancy') {
    if (form.expectedDate === null) return { expectedDate: MISSING.pregnancy };
    return form.expectedDate < today && form.expectedDate !== before?.expectedDate
      ? { expectedDate: 'historyExpectedPast' }
      : {};
  }
  const errors: FormErrors = {};
  if (form.main.trim() === '') errors.main = MISSING[form.type];
  if (form.year !== '' && (form.type === 'chronic' || form.type === 'surgery')) {
    const year = /^\d{4}$/.test(form.year) ? Number(form.year) : 0;
    if (year < HISTORY_RULES.yearMin) errors.year = 'historyYearWrong';
    else if (year > Number(today.slice(0, 4))) errors.year = 'historyYearFuture';
  }
  return errors;
}

interface Fields {
  agent?: string;
  reaction?: string | null;
  severity?: Severity | null;
  code?: string | null;
  listVersion?: string | null;
  text?: string | null;
  sinceYear?: number | null;
  name?: string;
  dose?: string | null;
  anticoagulant?: boolean;
  year?: number | null;
  expectedDate?: string;
}

const orNull = (typed: string) => (typed.trim() === '' ? null : typed.trim());
const yearOrNull = (typed: string) => (typed === '' ? null : Number(typed));

/** The fields of the form's type; null for an optional one left empty. */
function fieldsOf(form: HistoryForm): Fields {
  const main = form.main.trim();
  switch (form.type) {
    case 'allergy':
      return { agent: main, reaction: orNull(form.reaction), severity: form.severity };
    case 'chronic':
      return {
        code: form.listed?.code ?? null,
        listVersion: form.listed?.listVersion ?? null,
        text: form.listed ? null : main,
        sinceYear: yearOrNull(form.year),
      };
    case 'medication':
      return { name: main, dose: orNull(form.dose), anticoagulant: form.anticoagulant };
    case 'surgery':
      return { name: main, year: yearOrNull(form.year) };
    case 'pregnancy':
      return form.expectedDate === null ? {} : { expectedDate: form.expectedDate };
    case 'family':
    case 'social':
    case 'blood_group':
      return { text: main };
  }
}

/** «تنبيه» is sent only where it can be seen and changed. */
const flagOf = (form: HistoryForm) => flagMatters(form) && form.flagged;

/** The body of an addition. */
export function additionOf(form: HistoryForm): Schemas['AddHistoryItemRequest'] {
  const said = Object.fromEntries(Object.entries(fieldsOf(form)).filter(([, v]) => v !== null));
  return { ...said, type: form.type, flagged: flagOf(form) };
}

/**
 * Only what the person changed since they opened the item, so another's change of the rest stays;
 * empty when nothing did.
 */
export function changeOf(form: HistoryForm, before: HistoryForm): Fields & { flagged?: boolean } {
  const was: Fields = fieldsOf(before);
  const now: Fields = fieldsOf(form);
  const changed = (Object.keys(now) as (keyof Fields)[]).filter((key) => now[key] !== was[key]);
  // A disease is one choice: its code goes with its version and without a text.
  const sent = changed.some((k) => k === 'code' || k === 'listVersion' || k === 'text')
    ? [...new Set([...changed, ...(form.type === 'chronic' ? DISEASE : [])])]
    : changed;
  return {
    ...Object.fromEntries(sent.map((key) => [key, now[key]])),
    ...(flagMatters(form) && form.flagged !== before.flagged ? { flagged: form.flagged } : {}),
  };
}
const DISEASE = ['code', 'listVersion', 'text'] as const;

/** Items with `item` in its place: changed where it stood, new or just ended first among its own. */
export function withItem(items: readonly HistoryItem[], item: HistoryItem): HistoryItem[] {
  const held = items.find((i) => i.id === item.id);
  if (held && (held.ended === null) === (item.ended === null))
    return items.map((i) => (i.id === item.id ? item : i));
  const others = items.filter((i) => i.id !== item.id);
  const active = others.filter((i) => i.ended === null);
  const ended = others.filter((i) => i.ended !== null);
  return item.ended === null ? [item, ...active, ...ended] : [...active, item, ...ended];
}
