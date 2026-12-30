// Where a treatment that is added to a plan is carried out (slice B-02-03; spec B-02a criteria 5, 7;
// design/screens/dental-plans/add, add-outside): what is planned on the teeth already goes in as it is,
// and in a visit anything new is planned on them first, by the rules the chart has.
import {
  type Area,
  archOf,
  bridgeUnits,
  type ExtractionReason,
  ITEM_RULES,
  isTooth,
  isUpper,
  type Mouth,
  mustAsk,
  type Surface,
  stands,
  type ToothHeld,
} from '@shifa/dental-chart';
import { fitsRecords, kindOfTooth, needsNoRecord, type Per } from '@shifa/dental-plans';
import { toWesternDigits } from '@shifa/ui';
import type { Draft } from '../teeth/command.ts';
import { addOf, bridgeOf } from '../teeth/drafts.ts';
import type { TeethSaver } from '../teeth/teeth-saver.ts';
import { listed, placeWords, planName, whyWords } from '../teeth/text.ts';
import type { FreeRecord, PatientPlans, Treatment } from './data.ts';
import type { PlanItem } from './draft.ts';
import type { PlanWords } from './place.ts';

export interface Typed {
  readonly tooth: string;
  /** The other end of a bridge. */
  readonly to: string;
  readonly surfaces: readonly Surface[];
  readonly area: Area | null;
  readonly reason: ExtractionReason | null;
}
export const NOTHING: Typed = { tooth: '', to: '', surfaces: [], area: null, reason: null };

/** What a treatment is on the chart, and what has to be said to plan it there. */
export type Asks = 'nothing' | 'tooth' | 'bridge' | 'area';
export const fitOf = ({ dental }: Treatment) => dental.fits[0] ?? null;
export function asksOf(treatment: Treatment): Asks {
  const fit = fitOf(treatment);
  if (fit === null || needsNoRecord(treatment.dental)) return 'nothing';
  if (fit.item === 'bridge') return 'bridge';
  return ITEM_RULES[fit.item].on === 'area' ? 'area' : 'tooth';
}
export const areasOf = (per: Per): readonly Area[] =>
  per === 'arch'
    ? ['upper', 'lower', 'mouth']
    : ['q1', 'q2', 'q3', 'q4', 'upper', 'lower', 'mouth'];

/** «٣٦» and « 36 » are 36; null until it is two digits. */
export function toothOf(typed: string): number | null {
  const text = toWesternDigits(typed).trim();
  return /^\d{2}$/.test(text) ? Number(text) : null;
}
/** The teeth of a bridge from one end to the other; null where they are not of one jaw. */
export function spanBetween(mouth: Mouth, from: number, to: number): number[] | null {
  const arch = archOf(mouth.teeth, isUpper(from));
  const [a, b] = [arch.indexOf(from), arch.indexOf(to)];
  if (a < 0 || b < 0 || a === b) return null;
  return arch.slice(Math.min(a, b), Math.max(a, b) + 1);
}
/** The teeth on both sides of a gap: where the bridge over it would rest. */
export function besideGap(mouth: Mouth, gap: number): [string, string] | null {
  const arch = archOf(mouth.teeth, isUpper(gap));
  const at = arch.indexOf(gap);
  const [before, after] = [arch[at - 1], arch[at + 1]];
  return at < 0 || before === undefined || after === undefined
    ? null
    : [String(before), String(after)];
}

const sameTeeth = (a: readonly number[], b: readonly number[]) =>
  a.length === b.length && a.every((n) => b.includes(n));

export type Found =
  /** Something is still to be said. */
  | { readonly kind: 'wait' }
  | { readonly kind: 'wrong'; readonly at: 'tooth' | 'to' | 'place'; readonly why: string }
  /** Planned before and free: it goes in as it is. */
  | { readonly kind: 'planned'; readonly record: FreeRecord }
  | {
      readonly kind: 'new';
      readonly draft: Extract<Draft, { kind: 'add' }>;
      /** What stands in its way and would end, in words. */
      readonly ends: readonly string[];
      readonly teeth: readonly number[];
      readonly area: Area | null;
    };

export interface Placing {
  readonly treatment: Treatment;
  readonly typed: Typed;
  readonly mouth: Mouth;
  readonly saver: TeethSaver;
  readonly data: PatientPlans;
  /** The gap an implant was planned for, which a bridge may fill instead. */
  readonly gap: readonly number[];
  readonly words: PlanWords;
}

/** Where it would be, or what keeps it from being there. */
export function findPlace(placing: Placing): Found {
  const { treatment, typed, mouth, words } = placing;
  const { text } = words;
  const asks = asksOf(treatment);
  const { teeth: kinds } = treatment.dental;
  const wrong = (at: 'tooth' | 'to' | 'place', why: string): Found => ({ kind: 'wrong', at, why });
  if (asks === 'area')
    return typed.area === null ? { kind: 'wait' } : planned(placing, [], typed.area);
  const isThere = (n: number) => isTooth(n) && stands(mouth.teeth, n);
  const example = kinds.includes('milk') && !kinds.includes('molar') ? '54' : '16';
  const checked = (typedTooth: string, at: 'tooth' | 'to'): number | Found => {
    if (typedTooth.trim() === '') return { kind: 'wait' };
    const n = toothOf(typedTooth);
    if (n === null)
      return typedTooth.trim().length < 2
        ? { kind: 'wait' }
        : wrong(at, text('toothWrong', { example }));
    if (!isThere(n)) return wrong(at, text('toothWrong', { example }));
    if (kinds.length > 0 && !kinds.includes(kindOfTooth(n)))
      return wrong(at, text('toothUnfit', { tooth: n }));
    return n;
  };
  const from = checked(typed.tooth, 'tooth');
  if (typeof from !== 'number') return from;
  if (asks === 'tooth') return planned(placing, [from], null);
  const to = checked(typed.to, 'to');
  if (typeof to !== 'number') return to;
  const span = spanBetween(mouth, from, to);
  if (span === null) return wrong('to', text('teethWrong'));
  return planned(placing, span, null);
}

function planned(placing: Placing, on: readonly number[], area: Area | null): Found {
  const { treatment, typed, mouth, saver, data, gap, words } = placing;
  const { text, teeth: say } = words;
  const fit = fitOf(treatment);
  if (fit === null) return { kind: 'wait' };
  const { item } = fit;
  const record = data.free.find(
    (f) => f.serviceIds.includes(treatment.serviceId) && f.area === area && sameTeeth(f.teeth, on),
  );
  if (record !== undefined) return { kind: 'planned', record };
  const isHere = (r: ToothHeld) =>
    r.ended === null &&
    r.values.status === 'planned' &&
    r.values.item === item &&
    (area === null ? r.tooth !== null && on.includes(r.tooth) : r.area === area);
  const holder = data.held.find((h) => mouth.records.some((r) => r.id === h.recordId && isHere(r)));
  if (holder !== undefined)
    return { kind: 'wrong', at: 'place', why: text('toothHeld', { plan: holder.planName }) };

  const rule = ITEM_RULES[item];
  if (rule.on === 'surfaces' && typed.surfaces.length === 0) return { kind: 'wait' };
  if (item === 'extracted' && typed.reason === null) return { kind: 'wait' };
  const detail = fit.details.length === 1 || rule.detailNeeded ? (fit.details[0] ?? null) : null;
  const bare = draftOf(placing, on, area);
  if (bare === null) return { kind: 'wrong', at: 'to', why: text('teethWrong') };
  const draft = { ...bare, said: { ...bare.said, ...(detail === null ? {} : { detail }) } };
  const said = saver.check(draft);
  if ('held' in said)
    return { kind: 'wrong', at: 'place', why: say('whyHeld', { teeth: on.join('، ') }) };
  if ('refused' in said) {
    const why = `${whyWords(say, said.refused, on)}.`;
    const [one] = on;
    return {
      ...{ kind: 'wrong', at: on.length === 1 ? 'tooth' : 'place' },
      why: on.length === 1 ? `${text('toothUnfit', { tooth: one })} ${why}` : why,
    };
  }
  const ends = mouth.records.filter((r) => said.ends.includes(r.id)).map((r) => ({ record: r }));
  return {
    ...{ kind: 'new', teeth: on, area },
    draft: { ...draft, ends: said.ends },
    ends: mustAsk(item, ends).map(({ record: r }) =>
      listed([placeWords(say, r), planName(say, r.values)]),
    ),
  };
  function draftOf(
    { typed: { surfaces, reason } }: Placing,
    teeth: readonly number[],
    where: Area | null,
  ) {
    if (item === 'bridge') {
      const units = bridgeUnits(mouth, teeth, true, gap);
      return units === null ? null : bridgeOf(units, true);
    }
    const why = item === 'extracted' && reason !== null ? { reason } : {};
    if (where === null) return addOf(item, teeth, { planned: true, surfaces, reason: why });
    const whole = addOf(item, [0], { planned: true, surfaces: [], reason: {} });
    return {
      ...whole,
      parts: whole.parts.map((p) => ({ ...p, tooth: null, area: where })),
    };
  }
}

/** Another way on the very record a treatment has: «معدني» beside «زيركون» on the same tooth. */
export function fitsSame(
  treatment: Treatment,
  item: PlanItem,
  { mouth, treatments }: { mouth: Mouth | null; treatments: readonly Treatment[] },
): boolean {
  if (item.recordIds.length === 0) return false;
  const held = mouth?.records.filter((r) => item.recordIds.includes(r.id) && r.ended === null);
  // What the record is of, where the mouth is not read: what the treatment on it is for.
  const kind =
    held?.[0]?.values.item ??
    treatments.find((t) => t.serviceId === item.serviceId)?.dental.fits[0]?.item;
  if (kind === undefined) return false;
  const on = item.teeth.length === 0 ? [null] : item.teeth;
  return fitsRecords(
    treatment.dental,
    on.map((tooth) => ({ tooth, area: item.area, values: { item: kind, detail: null } })),
  );
}
/** Which of its records say a material the other way does not have: it is taken back to be open. */
export const saysAnother = (treatment: Treatment, item: PlanItem, mouth: Mouth): string | null =>
  mouth.records.find(
    ({ id, ended, values: { item: kind, detail } }) =>
      item.recordIds.includes(id) &&
      ended === null &&
      detail !== null &&
      !treatment.dental.fits.some(
        (f) => f.item === kind && (f.details.length === 0 || f.details.some((d) => d === detail)),
      ),
  )?.id ?? null;
