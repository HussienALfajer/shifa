// What a record ends (spec B-01a criterion 13): a filling the caries on its surfaces, a crown the
// caries of the tooth, an extraction all of it but what replaces it, and a treatment its own plan.
// The rules are the approved prototype's until a dentist confirms them; the slice file names where
// they were made stricter.
import type { EndKind, ToothValues } from './events.ts';
import type { Item } from './items.ts';
import { ITEM_RULES, isFound } from './items.ts';
import { isPlanned, on, type ToothHeld, unitsWith } from './mouth.ts';
import { coversArea, type Surface } from './teeth.ts';

/** A record about to be written, or one that stands. */
export interface Unit {
  readonly id: string;
  readonly tooth: number | null;
  readonly beside: boolean;
  readonly area: ToothHeld['area'];
  readonly values: ToothValues;
  /** The day it counts from. */
  readonly day: string;
}
export interface End {
  readonly record: ToothHeld;
  readonly how: Extract<EndKind, 'replaced' | 'done'>;
  /** The surfaces it takes; null: all of it. */
  readonly surfaces: readonly Surface[] | null;
}

/** After these nothing of the old tooth is in the mouth. */
const GONE: readonly Item[] = ['extracted', 'missing', 'implant'];
const CROWNS: readonly Item[] = ['crown', 'steel_crown'];
const isCrown = (item: Item) => CROWNS.includes(item);
export const common = (a: readonly Surface[], b: readonly Surface[]) =>
  a.filter((s) => b.includes(s));

/** Done with a day, by us or by who the patient was sent to: a new one, not one found. */
export const isNew = (values: ToothValues) =>
  !isPlanned(values) && (values.status === 'done_here' || values.doneOn !== null);

type Taken = Pick<End, 'how' | 'surfaces'> | null;
const REPLACED: Taken = { how: 'replaced', surfaces: null };
const DONE: Taken = { how: 'done', surfaces: null };

const partly = (how: End['how'], over: readonly Surface[], all: readonly Surface[]): Taken =>
  over.length === 0 ? null : { how, surfaces: over.length === all.length ? null : over };

/** The tooth is out, was never there, or gave way to an implant. */
function goneTakes(x: ToothValues, r: ToothValues, others: readonly ToothHeld[]): Taken {
  if (r.item === 'space_maintainer') return x.item === 'implant' ? REPLACED : null;
  const implantPlanned = others.some((o) => o.values.item === 'implant' && isPlanned(o.values));
  if (isPlanned(r)) {
    if (r.item === 'implant') return x.item === 'implant' ? DONE : null;
    // The crown still to come on the implant.
    if (r.item === 'crown' && (x.item === 'implant' || implantPlanned)) return null;
    return r.item === 'extracted' ? DONE : REPLACED;
  }
  // An unerupted tooth is not in the mouth and still is there.
  if (x.item === 'missing' && r.item === 'impacted') return null;
  return REPLACED;
}

/** What `x` takes of `record`, both on one tooth; null: nothing. */
function takes(x: Unit, record: ToothHeld, others: readonly ToothHeld[]): Taken {
  const [a, r] = [x.values, record.values];
  if (r.item === 'bridge') return null;
  if (isPlanned(a)) {
    // An extraction takes the place of what was planned to keep the tooth.
    const kept = r.item === 'space_maintainer' || r.item === 'implant';
    return a.item === 'extracted' && isPlanned(r) && !kept ? REPLACED : null;
  }
  if (GONE.includes(a.item)) return goneTakes(a, r, others);
  const over = common(r.surfaces, a.surfaces);
  if (r.item === a.item) {
    const whole = r.surfaces.length === 0;
    if (isPlanned(r)) return whole ? DONE : partly('done', over, r.surfaces);
    const otherwise = isFound(a.item) && a.detail !== null && a.detail !== r.detail;
    if (!isNew(a) && !otherwise) return null;
    return whole ? REPLACED : partly('replaced', over, r.surfaces);
  }
  // Found after the treatment, it is new.
  if (r.item === 'caries' && record.since <= x.day) {
    if (isCrown(a.item)) return REPLACED;
    return a.item === 'filling' ? partly('replaced', over, r.surfaces) : null;
  }
  if (isCrown(a.item)) {
    if (isCrown(r.item)) return REPLACED;
    return r.item === 'filling' && isPlanned(r) ? REPLACED : null;
  }
  return null;
}

function areaTakes(x: Unit, r: ToothHeld): Taken {
  if (isPlanned(x.values) || r.values.item !== x.values.item || !x.area || !r.area) return null;
  if (x.values.item === 'scaling') {
    return isPlanned(r.values) && coversArea(x.area, r.area) ? DONE : null;
  }
  if (x.area !== r.area) return null;
  if (isPlanned(r.values)) return DONE;
  return isNew(x.values) ? REPLACED : null;
}

const isGap = (values: ToothValues) => values.role !== null && values.role !== 'abutment';

/** A bridge in the mouth ends the planned one of its gap, and a new one the old it covers. */
function bridgeTakes(units: readonly Unit[], records: readonly ToothHeld[]): End[] {
  const [first] = units;
  if (!first || isPlanned(first.values)) return [];
  const teeth = units.map((u) => u.tooth);
  const gaps = units.filter((u) => isGap(u.values)).map((u) => u.tooth);
  const bridges = records.filter((r) => r.ended === null && r.values.item === 'bridge');
  return bridges.flatMap((record): End[] => {
    const all = unitsWith(bridges, record);
    if (isPlanned(record.values)) {
      const same = all.some((r) => isGap(r.values) && gaps.includes(r.tooth));
      return same ? [{ record, how: 'done', surfaces: null }] : [];
    }
    const covered = all.every((r) => teeth.includes(r.tooth));
    return isNew(first.values) && covered ? [{ record, how: 'replaced', surfaces: null }] : [];
  });
}

/** What these units, one command's, end among the records. */
export function endsOf(records: readonly ToothHeld[], units: readonly Unit[]): End[] {
  if (units[0]?.values.item === 'bridge') return bridgeTakes(units, records);
  return units.flatMap((x) => {
    const at = on(records, x).filter((r) => r.id !== x.id);
    const byArea = ITEM_RULES[x.values.item].on === 'area';
    const all = byArea ? records.filter((r) => r.ended === null && r.id !== x.id) : at;
    return all.flatMap((record): End[] => {
      const taken = byArea ? areaTakes(x, record) : takes(x, record, at);
      return taken ? [{ record, ...taken }] : [];
    });
  });
}

/**
 * Of what a command ends, what the person is asked about first: not the caries under its filling or
 * crown, nor its own plan, which end as they should.
 */
export const mustAsk = (item: Item, ends: readonly End[]): End[] =>
  ends.filter(({ record: { values } }) => {
    if (values.item === item) return false;
    return values.item !== 'caries' || GONE.includes(item);
  });
