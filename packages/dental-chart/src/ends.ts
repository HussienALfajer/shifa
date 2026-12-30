// What a record ends (spec B-01a criterion 13): a filling the caries on its surfaces, a crown the
// caries of the tooth, an extraction all of it but what replaces it, and a treatment its own plan.
// The rules are the approved prototype's until a dentist confirms them; the slice file names where
// they were made stricter.
import type { EndKind, ToothValues } from './events.ts';
import type { Item } from './items.ts';
import { ITEM_RULES, isFound } from './items.ts';
import { isPlanned, on, type ToothHeld, unitsWith } from './mouth.ts';
import type { After } from './order.ts';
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
  /** The unit that ends it. */
  readonly by: string;
  readonly how: Extract<EndKind, 'replaced' | 'done'>;
  /** The surfaces it takes of a record on surfaces; null: the whole record. */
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

/** Done on a day before the other was: it is no news of it. */
export const isOlder = (a: ToothValues, b: ToothValues) =>
  a.doneOn !== null && b.doneOn !== null && a.doneOn < b.doneOn;

type Taken = Pick<End, 'how' | 'surfaces'> | null;
const REPLACED: Taken = { how: 'replaced', surfaces: null };
const DONE: Taken = { how: 'done', surfaces: null };

/** Named also where they are all that is left: each comes back when what took it is taken back. */
const partly = (how: End['how'], over: readonly Surface[]): Taken =>
  over.length === 0 ? null : { how, surfaces: over };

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
    if (isPlanned(r)) return whole ? DONE : partly('done', over);
    const otherwise = isFound(a.item) && a.detail !== null && a.detail !== r.detail;
    if ((!isNew(a) && !otherwise) || isOlder(a, r)) return null;
    return whole ? REPLACED : partly('replaced', over);
  }
  // Found after the treatment, it is new.
  if (r.item === 'caries' && record.since <= x.day) {
    if (isCrown(a.item)) return REPLACED;
    return a.item === 'filling' ? partly('replaced', over) : null;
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
  return isNew(x.values) && !isOlder(x.values, r.values) ? REPLACED : null;
}

const isGap = (values: ToothValues) => values.role !== null && values.role !== 'abutment';

const plannedHere = (records: readonly ToothHeld[], tooth: number | null) =>
  records.filter((r) => r.ended === null && r.tooth === tooth && isPlanned(r.values));
/**
 * One of two ways to fill a gap was taken: an implant in place ends the planned bridge that hangs
 * over it, all of it, and a bridge the implant planned in its gap, with its crown.
 */
function otherWay(x: Unit, records: readonly ToothHeld[]): End[] {
  if (isPlanned(x.values) || x.beside) return [];
  const here = plannedHere(records, x.tooth);
  const end = (record: ToothHeld): End => ({ record, by: x.id, how: 'replaced', surfaces: null });
  if (x.values.item === 'implant') {
    const over = here.find((r) => r.values.item === 'bridge' && isGap(r.values));
    return over
      ? unitsWith(records, over)
          .filter((r) => r.ended === null)
          .map(end)
      : [];
  }
  if (x.values.item !== 'bridge' || !isGap(x.values)) return [];
  const implant = here.some((r) => r.values.item === 'implant');
  return implant ? here.filter((r) => ['implant', 'crown'].includes(r.values.item)).map(end) : [];
}

/** A bridge in the mouth ends the planned one of its gap, and a new one the old it covers. */
function bridgeTakes(units: readonly Unit[], records: readonly ToothHeld[]): End[] {
  const [first] = units;
  if (!first || isPlanned(first.values)) return [];
  const teeth = units.map((u) => u.tooth);
  const gaps = units.filter((u) => isGap(u.values)).map((u) => u.tooth);
  const bridges = records.filter((r) => r.ended === null && r.values.item === 'bridge');
  return bridges.flatMap((record): End[] => {
    const all = unitsWith(bridges, record);
    const by = (units.find((u) => u.tooth === record.tooth) ?? first).id;
    if (isPlanned(record.values)) {
      const same = all.some((r) => isGap(r.values) && gaps.includes(r.tooth));
      return same ? [{ record, by, how: 'done', surfaces: null }] : [];
    }
    const covered = all.every((r) => teeth.includes(r.tooth));
    const takes = covered && isNew(first.values) && !isOlder(first.values, record.values);
    return takes ? [{ record, by, how: 'replaced', surfaces: null }] : [];
  });
}

/** What these units, one command's, end among the records; `after`: only of what was there before. */
export function endsOf(
  records: readonly ToothHeld[],
  units: readonly Unit[],
  after: After = () => true,
): End[] {
  return allTaken(records, units).flatMap((end): End[] => {
    const { by, record, surfaces } = end;
    if (surfaces === null) return after(by, record, null) ? [end] : [];
    const first = surfaces.filter((s) => after(by, record, s));
    return first.length > 0 ? [{ ...end, surfaces: first }] : [];
  });
}
function allTaken(records: readonly ToothHeld[], units: readonly Unit[]): End[] {
  const others = units.flatMap((x) => otherWay(x, records));
  if (units[0]?.values.item === 'bridge') return [...bridgeTakes(units, records), ...others];
  const taken = units.flatMap((x) => {
    const at = on(records, x).filter((r) => r.id !== x.id);
    const byArea = ITEM_RULES[x.values.item].on === 'area';
    const all = byArea ? records.filter((r) => r.ended === null && r.id !== x.id) : at;
    return all.flatMap((record): End[] => {
      const taken = byArea ? areaTakes(x, record) : takes(x, record, at);
      return taken ? [{ record, by: x.id, ...taken }] : [];
    });
  });
  return [...taken, ...others];
}

/**
 * Of what a command ends, what the person is asked about first: not the caries under its filling or
 * crown, nor its own plan, which end as they should.
 */
export const mustAsk = <E extends Pick<End, 'record'>>(item: Item, ends: readonly E[]): E[] =>
  ends.filter(({ record: { values } }) => {
    if (values.item === item) return false;
    return values.item !== 'caries' || GONE.includes(item);
  });
