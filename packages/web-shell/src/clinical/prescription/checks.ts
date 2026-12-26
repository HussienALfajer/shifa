// «الفحص التلقائي» in words (slice A-08-06; spec A-08 criteria 13–16; OD-10): what was compared with
// the recorded allergies, what was not and why, and always, last, what Shifa never checks. Nothing
// here says «آمن»: a line the server has not answered for is said to be unchecked.
import { DRUG_GROUPS_2026_1 } from '@shifa/clinical-templates/drug-groups';
import type { IconName, PrescriptionLineAlert, PrescriptionLineBadge } from '@shifa/ui';
import type { Alert } from '../alerts.tsx';
import type { PatientHead } from '../data.ts';
import { agentWords, type useClinicalText } from '../text.ts';
import type { DraftView } from './draft-saver.ts';
import { type DraftLine, duplicatesOf, type LineSafety } from './model.ts';
import { drugsCount, type RxText, spokenName } from './text.ts';

export type Sex = PatientHead['sex'];

/** What is known of a line's allergy check now. */
export type LineCheck =
  | 'pending'
  | 'clear'
  /** Compared with the agents the lists know; another recorded one is of none. */
  | 'partly'
  | 'names'
  | 'unchecked'
  | 'decide'
  | 'acknowledged';

/** The server's word about a line; null until it has seen it, free text too (its name is compared). */
export const safetyOf = (line: DraftLine, view: DraftView): LineSafety | null =>
  view.checks.get(line.id) ?? null;

/** The recorded agents that were compared. */
export const knownAgents = (view: DraftView, alerts: readonly Alert[]): string[] =>
  alerts.flatMap((a) =>
    a.kind === 'allergy' && a.label !== null && !view.summary.agentsUnknown.includes(a.label)
      ? [a.label]
      : [],
  );

export function checkOf(safety: LineSafety | null, known: number): LineCheck {
  if (safety === null) return 'pending';
  switch (safety.state) {
    case 'clear':
      return 'clear';
    case 'match':
    case 'related':
      return safety.acknowledgement === null ? 'decide' : 'acknowledged';
    case 'unchecked':
      if (safety.cause === 'list_hidden') return 'names';
      return safety.cause === 'unknown_agent' && known > 0 ? 'partly' : 'unchecked';
  }
}

/** What one line shows of its check, beside its name. */
export function badgesOf(
  text: RxText,
  line: DraftLine,
  { check, duplicate }: { check: LineCheck; duplicate: boolean },
): PrescriptionLineBadge[] {
  const badges: PrescriptionLineBadge[] = [];
  const add = (label: string, tone: PrescriptionLineBadge['tone']) => badges.push({ label, tone });
  if (line.free !== null) add(text('badgeFree'), 'outline');
  if (line.drug?.source === 'clinic') add(text('badgeClinic'), 'outline');
  if (line.drug?.special === true) add(text('badgeSpecial'), 'outline');
  if (check === 'unchecked') add(text('badgeUnchecked'), 'warning');
  if (check === 'names') add(text('badgeNamesOnly'), 'warning');
  if (check === 'pending') add(text('badgePending'), 'neutral');
  if (duplicate) add(text('badgeDuplicate'), 'warning');
  if (line.mark?.kind === 'copied') add(text('badgeCopied', { date: line.mark.date }), 'info');
  if (line.mark?.kind === 'merged') add(text('badgeMerged'), 'warning');
  if (line.drug?.state === 'withdrawn') add(text('badgeWithdrawn'), 'warning');
  if (line.drug?.state === 'archived') add(text('badgeArchived'), 'warning');
  return badges;
}

const groupName = (key: string | null | undefined) =>
  DRUG_GROUPS_2026_1.find((g) => g.key === key)?.nameAr ?? null;

/** The recorded allergy a drug meets, and why it is said. */
export function alertOf(
  text: RxText,
  clinical: ReturnType<typeof useClinicalText>,
  line: DraftLine,
  safety: LineSafety | null,
): PrescriptionLineAlert | undefined {
  if (safety?.state !== 'match' && safety?.state !== 'related') return undefined;
  const agents = agentWords(clinical, safety.allergies);
  const reactions = safety.allergies.flatMap((a) => a.reaction ?? []).join('، ');
  const group = groupName(line.drug?.group);
  const name = spokenName(line);
  const related = safety.state === 'related';
  const why =
    group === null
      ? text('allergyName', { name })
      : text(related ? 'allergyGroupRelated' : 'allergyGroup', { name, group });
  return {
    kind: safety.state,
    title: text(related ? 'allergyRelated' : 'allergyMatch', { agents }),
    text: reactions === '' ? why : `${why} ${text('allergyReaction', { reactions })}`,
  };
}

export interface CheckRow {
  id: string;
  tone: 'good' | 'warning' | 'danger' | 'never';
  icon: IconName;
  words: string;
}

export function checkRows(
  text: RxText,
  {
    view,
    alerts,
    sex,
    writing,
  }: { view: DraftView; alerts: readonly Alert[]; sex: Sex; writing: boolean },
): CheckRow[] {
  const rows: CheckRow[] = [];
  const add = (id: string, tone: CheckRow['tone'], words: string, icon?: IconName) => {
    rows.push({ id, tone, words, icon: icon ?? (tone === 'good' ? 'check' : 'warning') });
  };
  const known = knownAgents(view, alerts);
  const checks = view.lines.map((l) => checkOf(safetyOf(l, view), known.length));
  const count = (...of: LineCheck[]) => checks.filter((c) => of.includes(c)).length;
  const drugs = (n: number) => drugsCount(text, n);
  if (view.summary.allergyState === 'not_recorded')
    add('not-recorded', 'warning', text('checkNotRecorded', { sex }));
  else {
    const decide = count('decide');
    // Only its writer is asked.
    const asks = writing ? 'checkDecision' : 'checkDecisionDoctor';
    if (decide > 0) add('decide', 'danger', text(asks, { count: decide }));
    view.lines.forEach((line, i) => {
      const reason = safetyOf(line, view)?.acknowledgement?.reason;
      if (checks[i] === 'acknowledged' && reason !== undefined)
        add(
          `acknowledged:${line.id}`,
          'warning',
          text('checkAcknowledged', { index: String(i + 1), reason }),
        );
    });
    for (const agent of view.summary.agentsUnknown)
      add(`agent:${agent}`, 'warning', text('checkAgentUnknown', { agent }));
    const names = count('names');
    if (names > 0) add('names', 'warning', text('checkNamesOnly', { drugs: drugs(names) }));
    const clear = count('clear', 'partly');
    if (clear > 0)
      add(
        'clear',
        'good',
        view.summary.allergyState === 'none_known'
          ? text('checkClearNoAgents', { drugs: drugs(clear) })
          : known.length === 0
            ? text('checkClearRecorded', { drugs: drugs(clear) })
            : text('checkClear', { drugs: drugs(clear), agents: known.join('، ') }),
      );
    const unchecked = count('unchecked');
    if (unchecked > 0) {
      // Every recorded allergy, the compared ones too: what is left to do by hand is all of them.
      const agents = alerts.flatMap((a) => (a.kind === 'allergy' && a.label ? [a.label] : []));
      add(
        'unchecked',
        'warning',
        agents.length === 0
          ? text('checkUncheckedNoAgents', { drugs: drugs(unchecked) })
          : text('checkUnchecked', { drugs: drugs(unchecked), agents: agents.join('، ') }),
      );
    }
    const pending = count('pending');
    if (pending > 0)
      add('pending', 'never', text('checkPending', { drugs: drugs(pending) }), 'clock');
  }
  if (view.lines.length > 0) {
    if (duplicatesOf(view.lines).size > 0) add('duplicate', 'warning', text('checkDuplicate'));
    else add('duplicate', 'good', text('checkNoDuplicate'));
  }
  add('never', 'never', text('checkNever'), 'minus');
  return rows;
}
