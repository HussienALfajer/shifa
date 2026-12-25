// What a doctor's request holds while it is typed (slice A-11a-03; spec A-11a criteria 1, 3, 4): the
// fields, which papers it needs, and what is missing before it can be sent. The server decides again.
import type { Details, PaperKind, Verification } from './data.ts';
import type { PaperSteps } from './use-papers.ts';

export interface Draft {
  name: string;
  specialty: Details['specialty'] | null;
  licenceNumber: string;
  licenceEndsOn: string | null;
}

/**
 * `first`: every paper. `returned`: only what the platform sent back. `renew`: the new licence.
 * `edit`: the papers that prove what was changed.
 */
export type Mode = 'first' | 'returned' | 'renew' | 'edit';

export const KINDS: readonly PaperKind[] = ['identity', 'degree', 'licence'];

const clean = (draft: Draft): Draft => ({
  ...draft,
  name: draft.name.trim(),
  licenceNumber: draft.licenceNumber.trim(),
});

export function draftOf(state: Verification, mode: Mode, name: string): Draft {
  const known = state.pending?.details ?? state.approved;
  if (!known) return { name, specialty: null, licenceNumber: '', licenceEndsOn: null };
  // The date on the old licence is what a new one changes.
  return mode === 'renew' ? { ...known, licenceEndsOn: null } : { ...known };
}

export function changedFields(from: Draft, to: Draft): (keyof Draft)[] {
  const was = clean(from);
  const now = clean(to);
  return (['name', 'specialty', 'licenceNumber', 'licenceEndsOn'] as const).filter(
    (field) => was[field] !== now[field],
  );
}

const PROVES = {
  name: 'identity',
  specialty: 'degree',
  licenceNumber: 'licence',
  licenceEndsOn: 'licence',
} as const satisfies Record<keyof Draft, PaperKind>;

const paperOf = (state: Verification, kind: PaperKind) =>
  state.papers.find((p) => p.kind === kind)?.state ?? 'missing';

/** The papers the page lists, in their order. */
export function papersFor(
  mode: Mode,
  state: Verification,
  changed: readonly (keyof Draft)[],
  steps: PaperSteps,
): PaperKind[] {
  switch (mode) {
    case 'first':
      return [...KINDS];
    case 'returned':
      return KINDS.filter((kind) => paperOf(state, kind) !== 'missing');
    case 'renew':
      return KINDS.filter((kind) => kind === 'licence' || paperOf(state, kind) === 'ready');
    case 'edit': {
      const needed = new Set<PaperKind>(changed.map((field) => PROVES[field]));
      return KINDS.filter(
        (kind) => needed.has(kind) || paperOf(state, kind) === 'ready' || steps[kind] !== undefined,
      );
    }
  }
}

/** Those among `kinds` that the request still lacks. */
export const lacking = (
  mode: Mode,
  state: Verification,
  kinds: readonly PaperKind[],
): PaperKind[] =>
  kinds.filter((kind) => {
    const paper = paperOf(state, kind);
    return mode === 'returned' ? paper === 'returned' : paper !== 'ready';
  });

export type Field = 'name' | 'specialty' | 'licenceNumber' | 'licenceEndsOn';

/** The fields to mend before sending; `today` is the platform's. */
export function fieldProblems(draft: Draft, today: string): Field[] {
  const { name, specialty, licenceNumber, licenceEndsOn } = clean(draft);
  return [
    ...(name === '' ? (['name'] as const) : []),
    ...(specialty === null ? (['specialty'] as const) : []),
    ...(licenceNumber === '' ? (['licenceNumber'] as const) : []),
    ...(licenceEndsOn !== null && licenceEndsOn < today ? (['licenceEndsOn'] as const) : []),
  ];
}
