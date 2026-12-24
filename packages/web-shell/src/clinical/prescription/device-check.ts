// The allergy check on the device, for lines the server has not seen while there is no connection
// (slice A-08-08; spec A-08 criteria 13–15, «Offline»): the server's own matcher and lists, over the
// allergies among the alerts the page loaded. It only warns earlier: the server checks again when
// the lines reach it, and a reason is given, and a prescription issued, over its word alone.
// Loaded on demand, for the lists are of some weight.
import { PUBLISHED_ALLERGENS } from '@shifa/clinical-templates/allergens';
import { type AllergyChecker, allergyCheckers } from '@shifa/clinical-templates/allergy-check';
import { PUBLISHED_DRUGS } from '@shifa/clinical-templates/drugs';
import { foldArabic } from '@shifa/contracts';
import type { Alert } from '../alerts.tsx';
import type { DraftLine, LineSafety, Prescription } from './model.ts';

type Checked = Pick<DraftLine, 'drug' | 'free'>;
export type DeviceCheck = (line: Checked) => LineSafety;

const made = new Map<boolean, () => AllergyChecker>();

function checkers(namesOnly: boolean): () => AllergyChecker {
  const held = made.get(namesOnly);
  if (held) return held;
  const list = namesOnly ? undefined : PUBLISHED_DRUGS.at(-1);
  const next = allergyCheckers({
    agents: PUBLISHED_ALLERGENS.flatMap((l) => l.items),
    drugs: list?.items ?? [],
    groups: list?.groups ?? [],
    namesOnly,
    fold: foldArabic,
  });
  made.set(namesOnly, next);
  return next;
}

export function deviceCheck(
  alerts: readonly Alert[],
  { allergyState, namesOnly }: Prescription['safety'],
): DeviceCheck {
  const checker = checkers(namesOnly)();
  const allergies = alerts.flatMap((a): LineSafety['allergies'] =>
    a.kind === 'allergy' && a.label !== null && a.historyItemId !== null
      ? [
          {
            historyItemId: a.historyItemId,
            agent: a.label,
            reaction: a.detail,
            // The one severity a chip tells.
            severity: a.severity === 'critical' ? 'severe' : null,
            revision: 0,
          },
        ]
      : [],
  );
  return ({ drug, free }) => {
    const names = drug
      ? [drug.nameAr, drug.nameLatin, ...drug.tradeNames].filter((n) => n !== null)
      : [free?.name ?? ''];
    const { state, cause, met } = checker.check(
      { names, group: drug?.group ?? null, free: drug === null },
      allergies,
      allergyState !== 'not_recorded',
    );
    return { state, cause, allergies: [...met], acknowledgement: null };
  };
}
