// What the owner changed on «هوية العيادة والطباعة» (slice A-08-08; spec A-08 criteria 28, 29, 51, 52),
// by the field names the server uses in `changedFields`, over the page as it was read. So a save of
// someone else is laid under the draft, and a field both changed is known by its name alone.
import type { Schemas } from '@shifa/api-client-ts';
import { PRINT_RULES } from '@shifa/contracts';
import type { PrintSettings } from './data.ts';

export type Logo = PrintSettings['branding']['logo'];
export type LayoutKind = keyof PrintSettings['layouts'];
export type Layout = PrintSettings['layouts'][LayoutKind];
type Value = string | number | boolean | null | Logo;
export type Draft = Readonly<Record<string, Value>>;

export const EMPTY: Draft = {};

export const LAYOUT_KINDS = ['prescription', 'report'] as const satisfies readonly LayoutKind[];

/** The value a path names in the page. */
export function valueAt(page: PrintSettings, path: string): Value | undefined {
  const [group = '', key = '', last = ''] = path.split('.');
  if (group === 'branding') return page.branding[key as keyof PrintSettings['branding']];
  if (group === 'layouts') return page.layouts[key as LayoutKind][last as keyof Layout];
  const branch = page.branches.find((b) => b.id === key);
  return branch?.[last as 'secondLine' | 'footer'];
}

const PLAIN = new Set(['footer', 'secondLine']);
/** As it is sent: words trimmed, an empty line none. */
const cleaned = (path: string, value: Value): Value => {
  if (typeof value !== 'string') return value;
  const words = value.trim();
  return words === '' && PLAIN.has(path.split('.').at(-1) ?? '') ? null : words;
};
const same = (a: Value | undefined, b: Value) =>
  typeof a === 'object' && a !== null && typeof b === 'object' && b !== null
    ? a.fileId === b.fileId
    : a === b;

/** The draft with one field set. */
export const withField = (draft: Draft, path: string, value: Value): Draft => ({
  ...draft,
  [path]: value,
});
export const without = (draft: Draft, path: string): Draft =>
  Object.fromEntries(Object.entries(draft).filter(([key]) => key !== path));

/** The fields that differ from the page. */
export const changesOf = (page: PrintSettings, draft: Draft): string[] =>
  Object.entries(draft)
    .filter(([path, value]) => {
      const now = valueAt(page, path);
      // A branch archived meanwhile has nothing to change.
      return now !== undefined && !same(now, cleaned(path, value));
    })
    .map(([path]) => path);

/** The page with the draft over it, as it is typed. */
export function applied(page: PrintSettings, draft: Draft): PrintSettings {
  const of = <T extends object>(group: string, held: T): T =>
    Object.fromEntries(
      Object.entries(held).map(([key, value]) => {
        const path = `${group}.${key}`;
        return [key, path in draft ? draft[path] : value];
      }),
    ) as T;
  return {
    ...page,
    branding: of('branding', page.branding),
    layouts: {
      prescription: of('layouts.prescription', page.layouts.prescription),
      report: of('layouts.report', page.layouts.report),
    },
    branches: page.branches.map((b) => of(`branches.${b.id}`, b)),
  };
}

export type Problem = 'printedNameMissing' | 'mmRange';

const within = (value: number | null, min: number, max: number) =>
  value !== null && value >= min && value <= max;

/** What cannot be saved, by field. */
export function problemsOf(page: PrintSettings): Readonly<Record<string, Problem>> {
  const problems: Record<string, Problem> = {};
  if (page.branding.printedName.trim() === '')
    problems['branding.printedName'] = 'printedNameMissing';
  for (const kind of LAYOUT_KINDS) {
    const { topMm, bottomMm } = page.layouts[kind];
    if (!within(topMm, PRINT_RULES.topMin, PRINT_RULES.topMax))
      problems[`layouts.${kind}.topMm`] = 'mmRange';
    if (!within(bottomMm, PRINT_RULES.bottomMin, PRINT_RULES.bottomMax))
      problems[`layouts.${kind}.bottomMm`] = 'mmRange';
  }
  return problems;
}

const line = (words: string | null): string | null => {
  const kept = words?.trim() ?? '';
  return kept === '' ? null : kept;
};

export function bodyOf(page: PrintSettings): Schemas['SavePrintSettingsRequest'] {
  const { branding, layouts, branches, version } = page;
  return {
    expectVersion: version,
    branding: {
      ...branding,
      printedName: branding.printedName.trim(),
      secondLine: line(branding.secondLine),
      footer: line(branding.footer),
      logo: branding.logo && { fileId: branding.logo.fileId },
    },
    layouts,
    branches: branches.map(({ id, secondLine, footer }) => ({
      id,
      secondLine: line(secondLine),
      footer: line(footer),
    })),
  };
}
