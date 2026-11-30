// IANA time zones (spec A-04 criterion 1, OD-150; slice A-04-02). A branch's zone is a name the
// runtime's time zone data knows: the API's (Node's ICU) when it validates, the browser's when a
// form offers the list. `UTC` is accepted besides the canonical names `Intl.supportedValuesOf`
// gives. This file imports nothing, so the web apps can take it without the schemas.

/** The zone of a branch that has not chosen one: Syria's fixed UTC+3 (since October 2022). */
export const DEFAULT_TIME_ZONE = 'Asia/Damascus';

let known: ReadonlySet<string> | undefined;

function knownZones(): ReadonlySet<string> {
  known ??= new Set([...Intl.supportedValuesOf('timeZone'), 'UTC']);
  return known;
}

/** True for a canonical IANA zone name the runtime knows (`Asia/Damascus`, `UTC`). */
export function isIanaTimeZone(name: string): boolean {
  return name.length <= 64 && knownZones().has(name);
}
