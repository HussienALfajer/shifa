// A template or a bundle while it is written (slice A-08-07; `A08Templates`; spec A-08 criteria 17, 45),
// pure: what is on the screen, what the server takes of it, and why it cannot be saved yet. Its
// drug lines are the prescription's own, so one editor writes both.
import type { Schemas } from '@shifa/api-client-ts';
import { isCountable } from '@shifa/clinical-templates/instruction';
import { BUNDLE_RULES, PRESCRIPTION_RULES } from '@shifa/contracts';
import { type DraftLine, inputOf, lineOf } from '../prescription/model.ts';

export type PlanBundle = Schemas['PlanBundle'];
export type BundleParts = Schemas['BundleParts'];
export type FollowUpAfter = Schemas['BundleFollowUp'];
export type RxTemplate = Schemas['MyRxTemplate'];
export type PlatformTemplate = Schemas['PlatformRxTemplate'];
export type PartDiagnosis = Omit<Schemas['BundleDiagnosis'], 'id'>;
type PartsInput = Schemas['BundlePartsInput'];
type TemplateLine = Schemas['RxTemplateLineInput'];

export interface TemplateDraft {
  name: string;
  lines: readonly DraftLine[];
  /** The four below only of a bundle. */
  diagnoses: readonly PartDiagnosis[];
  advice: string;
  followUp: FollowUpAfter | null;
  shared: boolean;
}

export const EMPTY_TEMPLATE: TemplateDraft = {
  name: '',
  lines: [],
  diagnoses: [],
  advice: '',
  followUp: null,
  shared: false,
};

/** What is written: a new one, one of one's own, or a copy of another's. */
export type Editing =
  | { kind: 'template'; from: 'new' }
  | { kind: 'template'; from: 'own'; item: RxTemplate }
  | { kind: 'template'; from: 'platform'; item: PlatformTemplate }
  | { kind: 'bundle'; from: 'new' }
  | { kind: 'bundle'; from: 'own'; item: PlanBundle }
  | { kind: 'bundle'; from: 'shared'; item: PlanBundle };

/** `copyName`: «نسخة من …». */
export function draftOfEditing(
  editing: Editing,
  copyName: (name: string) => string,
): TemplateDraft {
  if (editing.from === 'new') return EMPTY_TEMPLATE;
  if (editing.from === 'platform') {
    const { nameAr, lines } = editing.item;
    return {
      ...EMPTY_TEMPLATE,
      name: copyName(nameAr).slice(0, PRESCRIPTION_RULES.templateNameMax).trim(),
      lines: lines.map(({ drug, dose, note }) =>
        lineOf({
          drug,
          dose,
          note,
          freeText: null,
          quantity: isCountable(dose.unit) ? { value: null, computed: true } : null,
          instruction: '',
        }),
      ),
    };
  }
  if (editing.kind === 'template') {
    const { name, lines } = editing.item;
    return { ...EMPTY_TEMPLATE, name, lines: lines.map((l) => lineOf(l)) };
  }
  const { name, shared, parts } = editing.item;
  const copied = editing.from === 'shared';
  return {
    name: copied ? copyName(name).slice(0, BUNDLE_RULES.nameMax).trim() : name,
    lines: parts.lines.map((l) => lineOf(l)),
    diagnoses: parts.diagnoses.map(({ kind, list, text, laterality, certainty }) => ({
      kind,
      list,
      text,
      laterality,
      certainty,
    })),
    advice: parts.advice ?? '',
    followUp: parts.followUp,
    shared: shared && !copied,
  };
}

/** What a template keeps of the lines: free text without its words is not one. */
export const templateLines = (lines: readonly DraftLine[]): TemplateLine[] =>
  lines.flatMap((line) => {
    const input = inputOf(line);
    if (input === null) return [];
    const { drug, freeText, dose, quantity, note } = input;
    return [{ drug, freeText, dose, quantity, note }];
  });

export const partsInput = (draft: TemplateDraft): PartsInput => ({
  diagnoses: draft.diagnoses.map(({ list, text, laterality, certainty }) => ({
    kind: list === null ? 'free_text' : 'list',
    code: list?.code ?? null,
    listVersion: list?.listVersion ?? null,
    text: list === null ? text : null,
    laterality,
    certainty,
  })),
  lines: templateLines(draft.lines),
  advice: draft.advice.trim() === '' ? null : draft.advice.trim(),
  followUp: draft.followUp,
});

export type WhyNot = 'whyName' | 'whyEmptyTemplate' | 'whyEmptyBundle' | 'whyInstruction';

/** Why it cannot be saved yet; null when it can. */
export function whyNot(kind: Editing['kind'], draft: TemplateDraft): WhyNot | null {
  // Dropping the line in silence would lose what was typed.
  if (draft.lines.some((l) => inputOf(l) === null)) return 'whyInstruction';
  if (kind === 'template' && draft.lines.length === 0) return 'whyEmptyTemplate';
  const parts = partsInput(draft);
  if (
    parts.lines.length === 0 &&
    parts.diagnoses.length === 0 &&
    parts.advice === null &&
    parts.followUp === null
  )
    return 'whyEmptyBundle';
  return draft.name.trim() === '' ? 'whyName' : null;
}

/** Two drafts with one key say the same to the server. */
export const templateKey = (draft: TemplateDraft): string => {
  const { name, shared, lines } = draft;
  // A free line without its words is written here only: it differs all the same.
  const open = lines.filter((l) => inputOf(l) === null).map((l) => l.free);
  return JSON.stringify([name.trim(), shared, partsInput(draft), open]);
};

/** A drug the lists offer no more. */
export const isGone = (line: { drug: { state: string } | null }): boolean =>
  line.drug !== null && line.drug.state !== 'active';

export type Order = 'used' | 'name';
/** The server's order is by use. */
export const ordered = <T extends { name: string }>(items: readonly T[], order: Order): T[] =>
  order === 'used' ? [...items] : items.toSorted((a, b) => a.name.localeCompare(b.name, 'ar'));
