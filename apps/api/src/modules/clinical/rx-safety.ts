// The allergy check of a prescription (spec A-08 criteria 13–15, 40, 41; slice A-08-03): each drug
// against the chart's active allergies as they are when it is asked, through the matcher of
// `@shifa/clinical-templates/allergy-check` and the lists clinics have now. A hidden list leaves
// names alone to compare, and the summary says so. It says what was compared and what was not; it
// never says a drug is safe, and nothing here looks at interactions or doses (criterion 16).
import { Inject, Injectable } from '@nestjs/common';
import { type AllergyChecker, allergyChecker } from '@shifa/clinical-templates/allergy-check';
import {
  type AllergyRecordState,
  foldArabic,
  type LineSafety,
  type RxLineContent,
  type SafetySummary,
} from '@shifa/contracts';
import type { Tx } from '@shifa/db';
import { listState } from '../clinical-lists/index.ts';
import { squashed } from './diagnosis-list.ts';
import { DRUG_LISTS, type DrugLists, liveOf, platformDrugs } from './drug-list.ts';
import { ALLERGEN_LISTS, type AllergenLists } from './history-input.ts';
import type { HistoryRow } from './history-store.ts';
import type { LineRow } from './rx-lines.ts';

type Compared = Pick<RxLineContent, 'drug' | 'freeText'>;
export type Finding = Omit<LineSafety, 'acknowledgement'>;

/** The check of one chart's drugs, over its active history. */
export interface ChartCheck {
  readonly of: (line: Compared) => Finding;
  readonly allergyState: AllergyRecordState;
  /** Agents no list knows, as they were typed. */
  readonly agentsUnknown: readonly string[];
  readonly namesOnly: boolean;
}

/** Whether a finding needs the doctor's reason before the drug is issued. */
export const meets = ({ state }: Pick<Finding, 'state'>): boolean =>
  state === 'match' || state === 'related';

@Injectable()
export class AllergyChecks {
  /** By the version of the drug list in force; '' while names alone are compared. */
  readonly #checkers = new Map<string, AllergyChecker>();

  constructor(
    @Inject(DRUG_LISTS) private readonly drugs: DrugLists,
    @Inject(ALLERGEN_LISTS) private readonly allergens: AllergenLists,
  ) {}

  async forChart(tx: Tx, active: readonly HistoryRow[]): Promise<ChartCheck> {
    const { live } = await platformDrugs(tx, this.drugs);
    const agents = liveOf(this.allergens, await listState(tx, 'allergens'));
    const list = agents === null ? null : live;
    const checker = this.#checker(list);
    const allergies = active.flatMap(({ id, type, fields }) =>
      type === 'allergy' && fields.agent !== undefined
        ? [
            {
              historyItemId: id,
              agent: fields.agent,
              reaction: fields.reaction ?? null,
              severity: fields.severity ?? null,
            },
          ]
        : [],
    );
    const allergyState =
      allergies.length > 0
        ? 'recorded'
        : active.some((r) => r.type === 'no_known_allergy')
          ? 'none_known'
          : 'not_recorded';
    return {
      of: ({ drug, freeText }) => {
        const names = drug
          ? [drug.nameAr, drug.nameLatin, ...drug.tradeNames].filter((n) => n !== null)
          : [freeText?.name ?? ''];
        const { state, cause, met } = checker.check(
          { names, group: drug?.group ?? null, free: drug === null },
          allergies,
          allergyState !== 'not_recorded',
        );
        return { state, cause, allergies: [...met] };
      },
      allergyState,
      agentsUnknown: [
        ...new Map(
          allergies
            .filter((a) => !checker.knows(a.agent))
            .map(({ agent }) => [squashed(agent), agent]),
        ).values(),
      ],
      namesOnly: list === null,
    };
  }

  #checker(list: DrugLists[number] | null): AllergyChecker {
    const key = list?.version ?? '';
    const held = this.#checkers.get(key);
    if (held) return held;
    const checker = allergyChecker({
      agents: this.allergens.flatMap((l) => l.items),
      drugs: list?.items ?? [],
      groups: list?.groups ?? [],
      namesOnly: list === null,
      fold: foldArabic,
    });
    this.#checkers.set(key, checker);
    return checker;
  }
}

/** The finding with the reason given for it, while that answers every allergy it meets. */
export function answered(
  finding: Finding,
  { ackReason, ackAt, ackItemIds }: Pick<LineRow, 'ackReason' | 'ackAt' | 'ackItemIds'>,
): LineSafety {
  const said = new Set(ackItemIds ?? []);
  const holds =
    meets(finding) &&
    ackReason !== null &&
    ackAt !== null &&
    finding.allergies.every((a) => said.has(a.historyItemId));
  const acknowledgement = holds ? { reason: ackReason, at: ackAt.toISOString() } : null;
  return { ...finding, acknowledgement };
}

/** «الفحص التلقائي» over the lines of a prescription. */
export const summaryOf = (
  { allergyState, agentsUnknown, namesOnly }: ChartCheck,
  lines: readonly { id: string; safety: LineSafety }[],
): SafetySummary => ({
  compared: lines.filter((l) => l.safety.cause === null).map((l) => l.id),
  unchecked: lines.flatMap(({ id, safety: { cause } }) =>
    cause === null ? [] : [{ lineId: id, cause }],
  ),
  agentsUnknown: [...agentsUnknown],
  allergyState,
  namesOnly,
});
