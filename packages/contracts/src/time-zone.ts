// IANA time zones (spec A-04 criterion 1, OD-150; slice A-04-02). A branch's zone is a name the
// runtime's time zone data knows: the API's (Node's ICU) when it validates, the browser's when a
// form offers the list. Accepted: the canonical names `Intl.supportedValuesOf` gives, `UTC`, and
// any other `Area/City` name the runtime resolves (a browser may list `Europe/Kyiv` where Node's
// canonical list still says `Europe/Kiev`; review, 2026-11-30). Offsets (`+03:00`) are refused.
// This file imports nothing, so the web apps can take it without the schemas.

/** The zone of a branch that has not chosen one: Syria's fixed UTC+3 (since October 2022). */
export const DEFAULT_TIME_ZONE = 'Asia/Damascus';

/** `Area/City` or a single word (`UTC`); the database checks the same shape. */
const SHAPE = /^[A-Za-z][A-Za-z0-9_+-]*(\/[A-Za-z0-9_+-]+)*$/;

let known: ReadonlySet<string> | undefined;

function knownZones(): ReadonlySet<string> {
  known ??= new Set([...Intl.supportedValuesOf('timeZone'), 'UTC']);
  return known;
}

/**
 * The runtime resolves `name` to a zone it knows, as an alias spelled as IANA spells it: a mere
 * change of case (`asia/damascus`) is refused, so a branch stores one spelling.
 */
function resolvable(name: string): boolean {
  try {
    const resolved = new Intl.DateTimeFormat('en', { timeZone: name }).resolvedOptions().timeZone;
    return resolved === name || resolved.toLowerCase() !== name.toLowerCase();
  } catch {
    return false;
  }
}

/** True for an IANA zone name the runtime knows (`Asia/Damascus`, `UTC`, `Europe/Kyiv`). */
export function isIanaTimeZone(name: string): boolean {
  if (name.length === 0 || name.length > 64 || !SHAPE.test(name)) return false;
  return knownZones().has(name) || (name.includes('/') && resolvable(name));
}
