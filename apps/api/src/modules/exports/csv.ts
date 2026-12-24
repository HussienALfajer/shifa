// The archive's CSV files (spec A-12 criterion 34): UTF-8 with its mark, so that Excel reads Arabic,
// quoted as RFC 4180 says. The values are the database's own, changed in nothing: whoever moves the
// clinic to another system needs them exact. A text that begins as a formula does is one too; the
// Excel books, where text is only text, are for reading, and «اقرأني» says so.
export const BOM = '\ufeff';
const END = '\r\n';

/** Nothing between two commas is no value; `""` is an empty text. */
const field = (value: string | null): string => {
  if (value === null) return '';
  return value === '' || /[",\r\n]/.test(value) || value !== value.trim()
    ? `"${value.replaceAll('"', '""')}"`
    : value;
};

/**
 * Of `files/index.csv` alone, which people do open in Excel: a file's name begins as its sender liked,
 * and one that begins as a formula is told apart from one by a sign before it.
 */
export const asText = (value: string | null): string | null =>
  value !== null && /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;

export const csvLine = (values: readonly (string | null)[]): string =>
  `${values.map(field).join(',')}${END}`;

/** A small file at once. */
export const csvFile = (
  head: readonly string[],
  lines: readonly (readonly (string | null)[])[],
): Buffer => Buffer.from(BOM + csvLine(head) + lines.map(csvLine).join(''), 'utf8');
