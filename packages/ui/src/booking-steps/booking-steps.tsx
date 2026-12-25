// BookingSteps (slice A-11a-05), as the owner approved the sheet on 2026-12-24 ("Shifa Screens · Clinic
// web", page "Proposals", A11SheetComponents; its place is A11Book): where a patient stands in the few
// steps of a booking. The words say it, the bars only repeat it, so nothing hangs on the colour.
import { cn } from '../lib/cn.ts';
import { type Direction, useDirection } from '../providers/direction-provider.tsx';

export interface BookingStepsProps {
  /** The step the patient is on, from 1. */
  step: number;
  /** How many steps there are (4 by default). */
  total?: number | undefined;
  /** What this step is about: «لمن الموعد». */
  label: string;
  className?: string | undefined;
}

const WORDS: Record<Direction, (step: string, total: string, label: string) => string> = {
  rtl: (step, total, label) => `الخطوة ${step} من ${total}: ${label}`,
  ltr: (step, total, label) => `Step ${step} of ${total}: ${label}`,
};

export function BookingSteps({ step, total = 4, label, className }: BookingStepsProps) {
  const words = WORDS[useDirection()](String(step), String(total), label);
  return (
    <div data-slot="booking-steps" className={cn('flex flex-col gap-2 font-ui', className)}>
      <div aria-hidden="true" className="grid auto-cols-fr grid-flow-col gap-1">
        {Array.from({ length: total }, (_, i) => (
          <span
            // The bars never reorder: the index is their identity.
            key={i}
            data-done={i < step || undefined}
            className="h-1 rounded-pill bg-border-default data-done:bg-brand-primary"
          />
        ))}
      </div>
      <p className="m-0 text-caption leading-body text-text-muted">{words}</p>
    </div>
  );
}
