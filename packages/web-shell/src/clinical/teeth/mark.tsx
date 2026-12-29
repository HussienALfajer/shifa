// Whether what was recorded on the teeth is saved, at the end of the tabs' line (the approved
// drawings): told aloud only when something is wrong, for «محفوظ» follows every press.
import { cn, Icon, type IconName } from '@shifa/ui';
import type { Visit } from '../data.ts';
import { momentOn } from '../text.ts';
import type { DentalText } from './text.ts';
import type { VisitTeeth } from './use-teeth.ts';

const GOOD = 'text-status-success-fg';
const WARN = 'text-status-warning-fg';
const BAD = 'text-status-danger-fg';
const PLAIN = 'text-text-muted';

type Mark = readonly [icon: IconName, words: string, look: string, aloud: boolean];
function markOf(text: DentalText, visit: Visit, { view, online, kept }: VisitTeeth): Mark {
  const { state, clashes } = view;
  const time = (at: string) => ({ time: momentOn(at, visit) });
  if (visit.signed !== null)
    return ['check-circle', text('markSigned', time(visit.signed.at)), GOOD, false];
  if (state.kind === 'closed') return ['warning', text('markClosed'), BAD, true];
  if (visit.teeth !== 'record') return ['eye', text('markRead'), PLAIN, false];
  if (state.kind === 'conflict') {
    const number = clashes[0]?.teeth[0] ?? 0;
    const words =
      number === 0 ? text('markClashMouth') : text('markClash', { number: String(number) });
    return ['warning', words, WARN, true];
  }
  if (state.kind === 'sending' && online)
    return ['clock', text('markSending', { count: state.count }), PLAIN, false];
  if (state.kind === 'sending' || state.kind === 'waiting') {
    const words = text(kept.keeps ? 'markWaiting' : 'markWaitingHere', { count: state.count });
    return [online ? 'clock' : 'wifi-slash', words, WARN, true];
  }
  if (state.kind === 'refused') return ['warning', text('markRefused'), BAD, true];
  // Nothing waits; the green word alone would read as «connected».
  if (!online) return ['wifi-slash', text('markSavedOffline'), WARN, true];
  const at = state.kind === 'saved' ? state.at : null;
  return at === null
    ? ['cloud-check', text('markOpened', time(visit.createdAt)), GOOD, false]
    : ['cloud-check', text('markSavedAt', time(at)), GOOD, false];
}

export function TeethMark({
  visit,
  teeth,
  text,
}: {
  visit: Visit;
  teeth: VisitTeeth;
  text: DentalText;
}) {
  const [icon, words, look, aloud] = markOf(text, visit, teeth);
  return (
    <>
      <span
        data-testid="teeth-state"
        data-state={teeth.view.state.kind}
        className={cn('inline-flex items-center gap-2 text-data leading-body', look)}
      >
        <Icon name={icon} />
        {words}
      </span>
      <span role="status" className="sr-only">
        {aloud ? words : ''}
      </span>
    </>
  );
}
