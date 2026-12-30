// What cannot be recorded, and why (spec B-01a criteria 14, 15): asked by the screen before a press
// and by the server before a write, of the same mouth.
import { common, isNew, isOlder, type Unit } from './ends.ts';
import type { Role, ToothValues } from './events.ts';
import { ITEM_RULES, isFound } from './items.ts';
import { isGone, isPlanned, type Mouth, on, type ToothHeld, unitsWith } from './mouth.ts';
import type { Impossible } from './reasons.ts';
import { isMilk, sharesPlace, spanOf, stands, type Teeth } from './teeth.ts';

export interface Problem {
  readonly reason: Impossible;
  readonly tooth: number | null;
}
const has = (at: readonly ToothHeld[], item: ToothValues['item'], planned: boolean) =>
  at.some((r) => r.values.item === item && isPlanned(r.values) === planned);

/** No tooth stands here, or none will once what is planned is carried out. */
const isGap = (at: readonly ToothHeld[], planned: boolean): boolean =>
  isGone(at) || (planned && has(at, 'extracted', true));
/** Nothing here holds a bridge; for a planned one an implant to come does. */
export const isEmpty = (at: readonly ToothHeld[], planned: boolean): boolean =>
  isGap(at, planned) && !(planned && has(at, 'implant', true));

/** Whether what is said of the record fits its item. */
function whyNotSaid({ tooth, beside, area, values }: Unit): Impossible | null {
  const rule = ITEM_RULES[values.item];
  if (rule.on === 'area') {
    if (area === null || tooth !== null) return 'wrong_place';
    if (values.item === 'denture' && area.startsWith('q')) return 'wrong_place';
  } else if (tooth === null || area !== null) return 'wrong_place';
  if (beside && ['bridge', 'implant', 'missing'].includes(values.item)) return 'not_beside';
  if (rule.found) {
    if (isPlanned(values)) return 'not_plannable';
    if (values.status !== 'finding') return 'wrong_status';
  } else if (values.status === 'finding') return 'wrong_status';
  if (rule.on === 'surfaces' ? values.surfaces.length === 0 : values.surfaces.length > 0) {
    return rule.on === 'surfaces' ? 'needs_surfaces' : 'wrong_detail';
  }
  if (values.detail !== null && !rule.details?.some((d) => d === values.detail)) {
    return 'wrong_detail';
  }
  if (values.detailText !== null && !rule.details) return 'wrong_detail';
  if (rule.detailNeeded && values.detail === null) return 'needs_detail';
  if (values.reason !== null || values.reasonText !== null) {
    if (values.item !== 'extracted') return 'wrong_detail';
  }
  if (values.referred && isFound(values.item)) return 'wrong_status';
  return (values.item === 'bridge') === (values.role !== null) ? null : 'wrong_role';
}

/** The same is recorded already, and this one says nothing new. */
function isRepeat(x: ToothValues, at: readonly ToothHeld[]): boolean {
  return at.some(({ values: r }) => {
    if (r.item !== x.item || isPlanned(r) !== isPlanned(x)) return false;
    if (x.surfaces.length > 0 && common(x.surfaces, r.surfaces).length === 0) return false;
    if (isPlanned(x)) return true;
    if (isNew(x)) return ['extracted', 'implant'].includes(x.item) || isOlder(x, r);
    return !isFound(x.item) || x.detail === null || x.detail === r.detail;
  });
}

/** A record on one tooth. */
function whyNotOn(
  tooth: number | null,
  x: ToothValues,
  at: readonly ToothHeld[],
): Impossible | null {
  const planned = isPlanned(x);
  const gone = isGone(at);
  const implant = has(at, 'implant', false);
  const taken = planned && has(at, 'extracted', true);
  const { item } = x;
  if (item === 'crown') {
    if (planned && has(at, 'implant', true)) return null;
    if (gone) return planned ? 'plan_replacement_first' : 'no_tooth';
    return taken ? 'extraction_planned' : null;
  }
  if (item === 'implant' && tooth !== null && isMilk(tooth)) return 'milk_tooth';
  const alone = ['implant', 'extracted', 'missing', 'space_maintainer', 'impacted'].includes(item);
  if (alone && implant) return 'implant_here';
  if (item === 'implant') return planned && !gone && !taken ? 'tooth_still_there' : null;
  if (item === 'space_maintainer') return gone || planned ? null : 'no_space';
  const extracted = has(at, 'extracted', false);
  if (item === 'impacted') return extracted ? 'no_tooth' : null;
  // An impacted tooth is not in the mouth, and is taken out like any other.
  if (item === 'extracted' && has(at, 'impacted', false) && !extracted) return null;
  if (gone) return 'no_tooth';
  if (implant) return 'implant_here';
  if (item === 'extracted') return null;
  if (taken) return 'extraction_planned';
  return item === 'pulpotomy' && planned && has(at, 'root_canal', false)
    ? 'canal_already_treated'
    : null;
}

/** The role of each tooth of a span: what can hold the bridge holds it, and the rest hangs. */
export function rolesOf(empty: readonly boolean[]): Role[] {
  const holds = empty.map((e) => !e);
  const [first, last] = [holds.indexOf(true), holds.lastIndexOf(true)];
  return empty.map((e, i) => {
    if (!e) return 'abutment';
    return first >= 0 && i > first && i < last ? 'pontic' : 'cantilever';
  });
}
/**
 * The units a bridge over these teeth would have; null where they are no span of an arch. `instead`:
 * gaps it hangs over although an implant is planned there too, the other way to fill them, of which
 * the patient takes one (spec B-02a criterion 7).
 */
export function bridgeUnits(
  mouth: Pick<Mouth, 'teeth' | 'records'>,
  chosen: readonly number[],
  planned: boolean,
  instead: readonly number[] = [],
): { tooth: number; role: Role }[] | null {
  const span = spanOf(mouth.teeth, chosen);
  if (!span) return null;
  const at = (tooth: number) => on(mouth.records, { tooth, beside: false, area: null });
  const roles = rolesOf(
    span.map(
      (n) => isEmpty(at(n), planned) || (planned && instead.includes(n) && isGap(at(n), true)),
    ),
  );
  return span.map((tooth, i) => ({ tooth, role: roles[i] ?? 'pontic' }));
}

function whyNoBridge(mouth: Mouth, units: readonly Unit[]): Problem | null {
  const no = (reason: Impossible, tooth: number | null = null) => ({ reason, tooth });
  const [first] = units;
  if (!first || units.length < 2) return no('needs_two_teeth');
  const teeth = units.flatMap((u) => (u.tooth === null ? [] : [u.tooth]));
  const milk = teeth.find(isMilk);
  if (milk !== undefined) return no('milk_tooth', milk);
  const planned = isPlanned(first.values);
  const roleOf = (n: number) => units.find((u) => u.tooth === n)?.values.role;
  const hung = teeth.filter((n) => roleOf(n) !== 'abutment');
  const span = bridgeUnits(mouth, teeth, planned, hung);
  if (!span) return no('not_adjacent');
  const ids = new Set(units.map((u) => u.id));
  if (units.every((u) => u.values.role === 'abutment')) return no('no_gap');
  if (units.every((u) => u.values.role !== 'abutment')) return no('no_abutment');
  for (const { tooth, role } of span) {
    const at = on(mouth.records, { tooth, beside: false, area: null });
    const said = roleOf(tooth);
    if (said === 'abutment' && role !== 'abutment') {
      return no(has(at, 'implant', true) ? 'implant_not_placed' : 'no_tooth', tooth);
    }
    if (said !== 'abutment' && role === 'abutment') return no('tooth_still_there', tooth);
    if (said !== role) return no('wrong_role', tooth);
    const other = at.find(
      (r) => r.values.item === 'bridge' && isPlanned(r.values) === planned && !ids.has(r.id),
    );
    // A new bridge takes the place of an old one it covers whole.
    const covered =
      other &&
      unitsWith(mouth.records, other).every((r) => r.tooth !== null && teeth.includes(r.tooth));
    const newer = other && isNew(first.values) && !isOlder(first.values, other.values);
    if (other && !(covered && newer)) return no('tooth_in_bridge', tooth);
  }
  return null;
}

/** Why these units, one command's, cannot be; null when they can. The mouth is without them. */
export function whyNot(mouth: Mouth, units: readonly Unit[]): Problem | null {
  for (const x of units) {
    const said = whyNotSaid(x);
    if (said) return { reason: said, tooth: x.tooth };
    if (x.tooth !== null && !stands(mouth.teeth, x.tooth)) {
      return { reason: 'not_for_dentition', tooth: x.tooth };
    }
  }
  if (units[0]?.values.item === 'bridge') return whyNoBridge(mouth, units);
  for (const x of units) {
    const at = on(mouth.records, x);
    const why =
      (x.tooth === null ? null : whyNotOn(x.tooth, x.values, at)) ??
      // Scaling is done again and again; a planned one only once.
      (isRepeat(x.values, at) && !(x.values.item === 'scaling' && !isPlanned(x.values))
        ? 'already_recorded'
        : null);
    if (why) return { reason: why, tooth: x.tooth };
  }
  return null;
}

/**
 * The surfaces of a caries or a filling that say something new: those recorded already, by the same
 * item in the same layer, are left out; all of them when none is new, for `whyNot` to refuse.
 */
export function openSurfaces(x: ToothValues, at: readonly ToothHeld[]): ToothValues['surfaces'] {
  const open = x.surfaces.filter((s) => !isRepeat({ ...x, surfaces: [s] }, at));
  return open.length > 0 ? open : x.surfaces;
}

const isTwice = (a: ToothValues, b: ToothValues) =>
  a.item === b.item &&
  isPlanned(a) === isPlanned(b) &&
  (a.surfaces.length === 0 || common(a.surfaces, b.surfaces).length > 0);

/** What stands on a place and cannot: `tooth:reason`, for what a write leaves behind it. */
export function conflicts(records: readonly ToothHeld[], teeth: Teeth): Map<string, Problem> {
  const found = new Map<string, Problem>();
  const say = (r: ToothHeld, reason: Impossible) =>
    found.set(`${r.id}:${reason}`, { reason, tooth: r.tooth });
  const live = records.filter((r) => r.ended === null && r.tooth !== null);
  for (const at of Map.groupBy(live, (r) => `${String(r.tooth)}${String(r.beside)}`).values()) {
    const gone = isGone(at);
    const implant = has(at, 'implant', false);
    const to = has(at, 'implant', true);
    const taken = has(at, 'extracted', true);
    for (const r of at) {
      const { item, status } = r.values;
      const planned = status === 'planned';
      if (item === 'bridge') {
        const fits = r.values.role === 'abutment' ? !isEmpty(at, planned) : isGap(at, planned);
        const whole = unitsWith(records, r).every((u) => u.ended === null);
        if (!fits || !whole) say(r, 'tooth_in_bridge');
      } else if (planned && item === 'implant') {
        if (!gone && !taken) say(r, 'still_needed');
      } else if (item === 'space_maintainer') {
        if (implant || (!planned && !gone)) say(r, 'still_needed');
      } else if (planned && item === 'crown') {
        if (!to && (gone || taken)) say(r, 'still_needed');
      } else if (item !== 'missing' && item !== 'extracted' && item !== 'impacted') {
        if (gone || (implant && !['implant', 'crown'].includes(item))) say(r, 'no_tooth');
        else if (planned && taken) say(r, 'extraction_planned');
      } else if (implant || (item === 'impacted' && has(at, 'extracted', false))) {
        say(r, 'no_tooth');
      } else if (item === 'extracted' && planned && gone && !has(at, 'impacted', false)) {
        say(r, 'no_tooth');
      }
      if (at.some((o) => o.id !== r.id && isTwice(o.values, r.values))) say(r, 'already_recorded');
    }
  }
  for (const r of live) {
    if (r.tooth === null || stands(teeth, r.tooth)) continue;
    const place = sharesPlace(r.tooth);
    if (r.values.item === 'bridge') say(r, 'tooth_in_bridge');
    // A milk tooth that made way keeps its records under the tooth that took its place.
    else if (!isMilk(r.tooth) || place === null || !stands(teeth, place))
      say(r, 'recorded_tooth_lost');
  }
  return found;
}
