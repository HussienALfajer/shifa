// A statement in words (slice A-12-06; drawings `A12Statements`, `A12MyStatement`): its state, its
// doctor's rule and the steps from what was collected to what is due. Every amount is the server's.
import type { Schemas } from '@shifa/api-client-ts';
import type { StatementsKey } from '@shifa/i18n';
import type { BadgeTone, IconName } from '@shifa/ui';
import { useTranslation } from 'react-i18next';
import { addDays } from '../../scheduling/format.ts';
import { dayText, type Money, monthText } from '../format.ts';
import type { Statement, StatementHead } from './data.ts';

export type StatementsText = (key: StatementsKey, values?: Record<string, unknown>) => string;
export type Rule = Schemas['CommissionRule'];

export function useStatementsText(): StatementsText {
  const { t } = useTranslation('statements');
  return (key, values) => t(key, values ?? {});
}

export interface StateLook {
  tone: BadgeTone;
  icon: IconName;
  word: StatementsKey;
}

const LOOK = {
  open: { tone: 'neutral', icon: 'clock', word: 'stateOpen' },
  ready: { tone: 'info', icon: 'file-text', word: 'stateReady' },
  approved: { tone: 'success', icon: 'check', word: 'stateApproved' },
  partly_paid: { tone: 'warning', icon: 'banknote', word: 'statePartly' },
  paid: { tone: 'success', icon: 'check-circle', word: 'statePaid' },
  carried: { tone: 'warning', icon: 'warning', word: 'stateCarried' },
} as const satisfies Record<StatementHead['state'], StateLook>;

export function stateLook({
  state,
  blockedBy,
  rule,
}: Pick<StatementHead, 'state' | 'blockedBy' | 'rule'>): StateLook {
  if (state === 'ready' && blockedBy !== null)
    return { tone: 'warning', icon: 'clock', word: 'stateWaits' };
  if (state === 'ready' && rule === null)
    return { tone: 'warning', icon: 'warning', word: 'stateNoRule' };
  return LOOK[state];
}

/** As the doctor reads it: an open month is «غير نهائي». */
export const myLook = (state: StatementHead['state']): StateLook =>
  state === 'open' ? { tone: 'warning', icon: 'clock', word: 'stateNotFinal' } : LOOK[state];

function labText(text: StatementsText, { lab, labPct }: Rule): string {
  if (lab === 'off') return text('labOff');
  return lab === 'full' ? text('labFull') : text('labPart', { pct: labPct ?? '' });
}

/** «35 بالمئة من 01/11/2026، ثم 40 بالمئة من 16/11/2026 · المخبر على العيادة». */
export function ruleText(text: StatementsText, rules: readonly Rule[]): string {
  const last = rules.at(-1);
  if (last === undefined) return text('ruleNone');
  const part = (r: Rule) => text('rulePct', { pct: r.pct, day: dayText(r.effectiveFrom) });
  // The lab is said once when every rule treats it alike.
  const alike = rules.every((r) => r.lab === last.lab && r.labPct === last.labPct);
  const said = rules
    .map((r) => (alike ? part(r) : `${part(r)} (${labText(text, r)})`))
    .map((rule, at) => (at === 0 ? rule : text('ruleThen', { rule })))
    .join('، ');
  return alike ? `${said} · ${labText(text, last)}` : said;
}

export const monthAfter = (month: string): string => addDays(`${month}-01`, 31).slice(0, 7);

export const isNegative = (m: Money): boolean => m.minor.startsWith('-');
export const isZero = (m: Money): boolean => /^-?0+$/.test(m.minor);
/** «−»: an amount that is taken off is written with its sign. */
export const taken = (m: Money): Money =>
  isZero(m) ? m : { ...m, minor: isNegative(m) ? m.minor.slice(1) : `-${m.minor}` };

export interface Step {
  key: string;
  label: string;
  amount: Money;
  /** The line of what is due. */
  main?: true;
}

const isDone = (
  state: Statement['state'],
): state is Exclude<Statement['state'], 'open' | 'ready'> => state !== 'open' && state !== 'ready';

/** The line of what is due: alone, and with the percentage that made it. */
const DUE = {
  staff: {
    done: ['ladderDue', 'ladderDueOf'],
    open: ['ladderSoFar', 'ladderSoFarOf'],
    ready: ['ladderShare', 'ladderShareOf'],
  },
  mine: {
    done: ['mineDue', 'mineDueOf'],
    open: ['mineSoFar', 'mineSoFarOf'],
    ready: ['mineShare', 'mineShareOf'],
  },
} as const;

/** `own`: the doctor reads their own. */
export function stepsOf(text: StatementsText, s: Statement, own: boolean): Step[] {
  const { ladder, state } = s;
  const { pct } = ladder;
  const lab = !isZero(ladder.labCost);
  const before = !isZero(ladder.adjustments) || !isZero(ladder.carriedIn);
  const negative = isNegative(ladder.total);
  // The percentage stands on the line of what is due, unless something comes between the two.
  const [plain, withPct] = DUE[own ? 'mine' : 'staff'][isDone(state) ? 'done' : state];
  const main = negative
    ? text('ladderCarried', { month: monthText(monthAfter(s.month)) })
    : pct !== null && !before
      ? text(withPct, { pct })
      : text(plain);
  return [
    {
      key: 'collected',
      label: text(own ? 'mineCollected' : 'ladderCollected'),
      amount: ladder.collected,
    },
    ...(lab
      ? [
          { key: 'lab', label: text('ladderLab'), amount: taken(ladder.labCost) },
          { key: 'afterLab', label: text('ladderAfterLab'), amount: ladder.afterLab },
        ]
      : []),
    ...(before
      ? [
          {
            key: 'own',
            label:
              pct === null
                ? text(own ? 'mineOwn' : 'ladderOwn')
                : text(own ? 'minePct' : 'ladderPct', { pct }),
            amount: ladder.own,
          },
        ]
      : []),
    ...(isZero(ladder.adjustments)
      ? []
      : [{ key: 'adjustments', label: text('ladderAdjustments'), amount: ladder.adjustments }]),
    ...(isZero(ladder.carriedIn)
      ? []
      : [{ key: 'carriedIn', label: text('ladderCarriedIn'), amount: ladder.carriedIn }]),
    { key: 'total', label: main, amount: ladder.total, main: true },
    ...(isDone(state) && !negative && s.paid !== null && s.remaining !== null
      ? [
          { key: 'paid', label: text('ladderPaid'), amount: s.paid },
          { key: 'left', label: text('ladderLeft'), amount: s.remaining },
        ]
      : []),
  ];
}

export function causeText(text: StatementsText, a: Statement['adjustments'][number]): string {
  const day = dayText(a.on);
  if (a.causeKey === 'refund') return text('causeRefund', { day });
  return text(a.causeKey === 'lab_cost' ? 'causeLab' : 'causeLate', { day });
}
