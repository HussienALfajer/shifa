// A patient's name as typed (spec A-03 criterion 1), apart from the schemas so a page loads the rule
// without them ('@shifa/contracts/patient-name', slice A-11a-05).
const LETTER = /^[\p{L}\p{M}]$/u;
const SCRIPT = /^[\p{sc=Arabic}\p{sc=Latin}\p{sc=Inherited}]$/u;
const IS_LETTER = /^\p{L}$/u;
const SEPARATORS = new Set([' ', '-', "'", '’']);

/**
 * One part of a patient's name (criterion 1): Arabic or Latin letters (with their marks), spaces,
 * hyphens and apostrophes, with at least one letter. The 1–40 length is the schema's. Shared by
 * the browser and the server.
 */
export function isPatientNamePart(value: string): boolean {
  let letters = 0;
  for (const char of value) {
    if (SEPARATORS.has(char)) continue;
    if (!LETTER.test(char) || !SCRIPT.test(char)) return false;
    if (IS_LETTER.test(char)) letters += 1;
  }
  return letters > 0;
}

/** A name part as stored: trimmed, runs of spaces as one. */
export function cleanPatientNamePart(value: string): string {
  return value.trim().replace(/ {2,}/g, ' ');
}

/** The display name (criterion 1): given, father, family; empty parts left out. */
export function patientDisplayName(parts: {
  givenName: string;
  fatherName: string | null;
  familyName: string | null;
}): string {
  return [parts.givenName, parts.fatherName, parts.familyName]
    .filter((p): p is string => p !== null)
    .map(cleanPatientNamePart)
    .filter((p) => p !== '')
    .join(' ');
}
