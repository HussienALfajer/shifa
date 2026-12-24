// What was typed on «الحجز عبر الإنترنت» and is not saved yet, for all its doctors (slice A-11a-03;
// `A11Online`; spec A-11a criteria 45, 46, 64). Only what the person changed is kept, with the version
// they were reading: another's change shows through, and a save over it is refused as stale instead
// of undoing it. A type's text is one for every doctor who offers it, so it is kept once.
import type { OnlineRule } from './data.ts';
import { draftOf, type OnlineDraft, rulesChanged } from './online-draft.ts';

interface RuleEdits {
  version: number;
  fields: Partial<Omit<OnlineDraft, 'bring'>>;
}
interface BringEdit {
  words: string;
  /** Null: its save failed and was read again, so it goes over what is kept now. */
  version: number | null;
}
export interface OnlineEdits {
  /** By schedule. */
  rules: Readonly<Record<string, RuleEdits>>;
  /** By type. */
  bring: Readonly<Record<string, BringEdit>>;
}
export const NO_EDITS: OnlineEdits = { rules: {}, bring: {} };

/** The rule with what was typed over it. */
export function viewOf(rule: OnlineRule, edits: OnlineEdits): OnlineDraft {
  const kept = draftOf(rule);
  const bring = Object.fromEntries(
    Object.entries(kept.bring).map(([id, words]) => [id, edits.bring[id]?.words ?? words]),
  );
  return { ...kept, ...edits.rules[rule.scheduleId]?.fields, bring };
}

export const ruleVersion = (rule: OnlineRule, edits: OnlineEdits): number =>
  edits.rules[rule.scheduleId]?.version ?? rule.version;
export const bringVersion = (
  type: Pick<OnlineRule['types'][number], 'id' | 'version'>,
  edits: OnlineEdits,
): number => edits.bring[type.id]?.version ?? type.version;

export function edited(
  edits: OnlineEdits,
  rule: OnlineRule,
  { bring, ...fields }: Partial<OnlineDraft>,
): OnlineEdits {
  const view = viewOf(rule, edits);
  // Typed back to what is kept: the next change starts from the rule as it is now.
  const before = rulesChanged(rule, view) ? edits.rules[rule.scheduleId] : undefined;
  const texts = rule.types.flatMap((type) => {
    const words = bring?.[type.id];
    if (words === undefined || words === view.bring[type.id]) return [];
    const started = view.bring[type.id] !== (type.bring ?? '') ? edits.bring[type.id] : undefined;
    return [[type.id, { words, version: started ? started.version : type.version }] as const];
  });
  return {
    rules:
      Object.keys(fields).length === 0
        ? edits.rules
        : {
            ...edits.rules,
            [rule.scheduleId]: {
              version: before?.version ?? rule.version,
              fields: { ...before?.fields, ...fields },
            },
          },
    bring: { ...edits.bring, ...Object.fromEntries(texts) },
  };
}

const without = <T>(all: Readonly<Record<string, T>>, ids: readonly string[]) =>
  Object.fromEntries(Object.entries(all).filter(([id]) => !ids.includes(id)));

/** `rule`: its fields alone; `all`: with the texts of its types. */
export const dropped = (
  edits: OnlineEdits,
  rule: OnlineRule,
  what: 'rule' | 'all',
): OnlineEdits => ({
  rules: without(edits.rules, [rule.scheduleId]),
  bring:
    what === 'rule'
      ? edits.bring
      : without(
          edits.bring,
          rule.types.map((t) => t.id),
        ),
});

/** The rule was saved, a text was not: the person was told, and saves it again as they typed it. */
export function saidAgain(edits: OnlineEdits, rule: OnlineRule): OnlineEdits {
  const { rules, bring } = dropped(edits, rule, 'rule');
  const own = rule.types.flatMap(({ id }) => {
    const edit = bring[id];
    return edit === undefined ? [] : [[id, { ...edit, version: null }] as const];
  });
  return { rules, bring: { ...bring, ...Object.fromEntries(own) } };
}
