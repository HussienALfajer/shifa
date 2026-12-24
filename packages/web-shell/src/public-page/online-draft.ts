// What is typed of a doctor's online rules before it is saved (slice A-11a-03; `A11Online`; spec A-11a
// criteria 14, 45, 46, 56, 64): the draft, what is wrong with it, what of it is sent, and the summary
// in words the clinic reads back.
import {
  ONLINE_RULES,
  PUBLIC_RULES,
  type PublicTextProblem,
  publicTextProblem,
  type SaveOnlineRuleRequest,
} from '@shifa/contracts';
import type { OnlineRule } from './data.ts';
import type { PublicPageText } from './text.ts';

export interface OnlineDraft {
  on: boolean;
  typeIds: readonly string[];
  daysAhead: number | null;
  noticeHours: number | null;
  deadlineHours: number | null;
  approval: boolean;
  capped: boolean;
  cap: number | null;
  /** By type: what a patient brings, as typed. */
  bring: Readonly<Record<string, string>>;
}

/** A first limit to start from when one is asked for. */
const FIRST_CAP = 6;

export const draftOf = (rule: OnlineRule): OnlineDraft => ({
  on: rule.on,
  typeIds: rule.typeIds,
  daysAhead: rule.daysAhead,
  noticeHours: rule.noticeHours,
  deadlineHours: rule.deadlineHours,
  approval: rule.approval,
  capped: rule.maxPerShift !== null,
  cap: rule.maxPerShift ?? FIRST_CAP,
  bring: Object.fromEntries(rule.types.map((t) => [t.id, t.bring ?? ''])),
});

const inside = (value: number | null, min: number, max: number) =>
  value !== null && Number.isInteger(value) && value >= min && value <= max;

export interface OnlineProblems {
  type: boolean;
  ahead: boolean;
  notice: boolean;
  deadline: boolean;
  cap: boolean;
  bring: Readonly<Record<string, PublicTextProblem>>;
}

export function problemsOf(draft: OnlineDraft): OnlineProblems {
  return {
    type: draft.on && draft.typeIds.length === 0,
    ahead: !inside(draft.daysAhead, ONLINE_RULES.daysAheadMin, ONLINE_RULES.daysAheadMax),
    notice: !inside(draft.noticeHours, 0, ONLINE_RULES.noticeHoursMax),
    deadline: !inside(draft.deadlineHours, 0, ONLINE_RULES.deadlineHoursMax),
    cap: draft.capped && !inside(draft.cap, 1, ONLINE_RULES.maxPerShiftMax),
    bring: Object.fromEntries(
      Object.entries(draft.bring).flatMap(([id, words]) => {
        const problem =
          words.trim() === '' ? null : publicTextProblem(words, PUBLIC_RULES.bringMax);
        return problem === null ? [] : [[id, problem]];
      }),
    ),
  };
}
export const isSound = (p: OnlineProblems): boolean =>
  !p.type && !p.ahead && !p.notice && !p.deadline && !p.cap && Object.keys(p.bring).length === 0;

type Fields = Omit<SaveOnlineRuleRequest, 'commandId' | 'expectVersion'>;

/** A sound draft as it is sent; the types in the order they are listed. */
export function fieldsOf(rule: OnlineRule, draft: OnlineDraft): Fields {
  return {
    on: draft.on,
    typeIds: rule.types.flatMap((t) => (draft.typeIds.includes(t.id) ? [t.id] : [])),
    daysAhead: draft.daysAhead ?? rule.daysAhead,
    noticeHours: draft.noticeHours ?? rule.noticeHours,
    deadlineHours: draft.deadlineHours ?? rule.deadlineHours,
    approval: draft.approval,
    maxPerShift: draft.capped ? draft.cap : null,
  };
}

/** The types whose text changed, with what to save: null takes the text away. */
export const broughtOf = (rule: OnlineRule, draft: OnlineDraft) =>
  rule.types.flatMap((type) => {
    const bring = (draft.bring[type.id] ?? '').trim();
    return bring === (type.bring ?? '') ? [] : [{ type, bring: bring === '' ? null : bring }];
  });

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
export const rulesChanged = (rule: OnlineRule, draft: OnlineDraft): boolean =>
  !same(fieldsOf(rule, draft), fieldsOf(rule, draftOf(rule))) ||
  // An emptied number falls back in `fieldsOf`: it is still a change that cannot be saved.
  draft.daysAhead === null ||
  draft.noticeHours === null ||
  draft.deadlineHours === null;
export const isDirty = (rule: OnlineRule, draft: OnlineDraft): boolean =>
  rulesChanged(rule, draft) || broughtOf(rule, draft).length > 0;

/** The rules read back in words, one sentence each. */
export function summaryOf(text: PublicPageText, rule: OnlineRule, fields: Fields): string {
  const { approval, maxPerShift } = fields;
  const said: string[] = [];
  if (rule.modes.includes('slots')) {
    said.push(text(approval ? 'sumAsk' : 'sumNow'));
    const hours = approval
      ? Math.max(ONLINE_RULES.approvalAheadHours, fields.noticeHours)
      : fields.noticeHours;
    const days = text('sumDays', { count: fields.daysAhead });
    said.push(
      hours === 0
        ? text('sumAheadOnly', { days })
        : text('sumAheadNotice', { days, hours: text('sumHours', { count: hours }) }),
      fields.deadlineHours === 0
        ? text('sumDeadlineNone')
        : text('sumDeadline', { hours: text('sumHours', { count: fields.deadlineHours }) }),
    );
  }
  if (rule.modes.includes('queue')) {
    said.push(text(approval ? 'sumQueueAsk' : 'sumQueueNow'), text('sumQueue'));
  }
  if (maxPerShift !== null) said.push(text('sumCap', { count: maxPerShift }));
  return said.join(' ');
}
