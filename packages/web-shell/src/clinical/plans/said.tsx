// Why a write of a plan was not kept, in the member's words (slice B-02-03; the B-02 screen contract's
// refusals): what they can do about it, and never a code.
import { Callout } from '@shifa/ui';
import type { ReactNode } from 'react';
import type { ClinicalResult } from '../data.ts';
import { listed } from '../teeth/text.ts';
import type { PlansText } from './words.ts';

export interface Said {
  readonly tone: 'warning' | 'danger';
  readonly title?: string | undefined;
  readonly words: string;
  /** Nothing came back: the same press sends the same command. */
  readonly isLost?: boolean;
}
type NotDone = Exclude<ClinicalResult<unknown>, { kind: 'ok' }>;

/** `named`: treatments by their id, for a refusal that is of some of them. */
export function refusedSaid(
  text: PlansText,
  result: NotDone,
  named: (ids: readonly string[]) => string,
): Said {
  if (result.kind === 'noAnswer')
    return {
      ...{ tone: 'danger', title: text('notSavedTitle'), words: text('notSavedText') },
      isLost: true,
    };
  return { tone: 'danger', words: refusedWords(text, result, named) };
}

function refusedWords(
  text: PlansText,
  { status, code, reasons, error }: Extract<NotDone, { kind: 'refused' }>,
  named: (ids: readonly string[]) => string,
): string {
  if (status === 429) return text('refusedBusy');
  const what = named(error.itemIds ?? []);
  switch (code) {
    case 'plan_stopped':
      return text('refusedStopped');
    case 'record_held': {
      const plans = [...new Set((error.held ?? []).map((h) => `«${h.planName}»`))];
      // Another plan of theirs that this member is not told by its name.
      return plans.length === 0
        ? text('refusedHeldAny')
        : text('refusedHeld', { plans: listed(plans) });
    }
    case 'record_changed':
      return text('refusedChanged');
    case 'record_ended':
      return text('recordEnded', { what });
    case 'service_off':
      return text('serviceOff', { what });
    case 'item_done':
      return text('itemDone');
    case 'patient_archived':
    case 'patient_merged':
      return text('refusedArchived');
    case 'discount_limit':
      return text('refusedLimit', { percent: error.limitPct ?? '' });
    case 'feature_unavailable':
      return text('refusedPack');
    case 'forbidden':
      return text('refusedForbidden');
    case 'currency_off':
      return text('currencyOff');
  }
  if (reasons.includes('no_price')) return text('refusedPrice');
  if (reasons.includes('reason_required')) return text('refusedReason');
  if (reasons.includes('choice_size')) return text('choiceSize');
  return text('refusedOther');
}

export function SaidCallout({ said, action }: { said: Said; action?: ReactNode }) {
  return (
    <Callout tone={said.tone} title={said.title} action={action}>
      {said.words}
    </Callout>
  );
}
