// «خطط المريض» (slice B-02-03; design/screens/dental-plans/several): the open ones first, as the server
// orders them, each with whose it is and how it stands.
import { Badge, type BadgeTone, Button } from '@shifa/ui';
import { Ask, ROW, ROWS } from './ask.tsx';
import type { DeskPlan, Plan } from './draft.ts';
import type { PlanWords } from './place.ts';

export const PLAN_TONE = {
  draft: 'neutral',
  offered: 'info',
  accepted: 'success',
  part: 'success',
  declined: 'neutral',
  expired: 'warning',
  completed: 'success',
  stopped: 'neutral',
} as const satisfies Record<Plan['state'], BadgeTone>;

/** Every treatment that was offered may have left it since: then those of its change. */
const countOf = (p: Plan | DeskPlan): number =>
  p.items.length > 0 || !('draftOf' in p) ? p.items.length : (p.draftOf?.items.length ?? 0);

export function OtherPlans({
  plans,
  openId,
  words: { text },
  onOpen,
  onClose,
}: {
  plans: readonly (Plan | DeskPlan)[];
  openId: string;
  words: PlanWords;
  onOpen: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <Ask
      title={text('patientPlansTitle')}
      about={text('openFirst')}
      no={text('close')}
      onClose={onClose}
      text={text}
    >
      <ul className={ROWS}>
        {plans.map((p) => (
          <li key={p.id} className={ROW}>
            <div className="flex min-w-0 flex-1 basis-(--shifa-width-37-5) flex-col">
              <b className="font-semibold">{p.name}</b>
              <span className="text-caption leading-body text-text-muted">
                {[
                  'dentist' in p ? p.dentist.name : p.dentistName,
                  text('treatments', { count: countOf(p) }),
                  ...(p.id === openId ? [text('openNow')] : []),
                ].join(' · ')}
              </span>
            </div>
            <Badge tone={PLAN_TONE[p.state]}>{text(`plan_${p.state}`)}</Badge>
            {p.id !== openId && (
              <Button
                size="sm"
                onClick={() => {
                  onOpen(p.id);
                }}
              >
                {text('openIt')}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </Ask>
  );
}
