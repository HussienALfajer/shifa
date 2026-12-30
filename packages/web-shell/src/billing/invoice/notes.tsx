// The invoice drawer's notes above its lines (slice A-06-11a; drawing `A06Invoice`): why an edit was
// not saved, and that the appointment had its invoice already.
import { Button, Callout } from '@shifa/ui';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useRef } from 'react';
import type { SessionView } from '../../session.ts';
import { useBillingText } from '../text.ts';
import type { Problem } from './use-editor.ts';

const PROBLEM_WORDS = {
  stale: ['invStaleTitle', 'invStaleText'],
  aboveLimit: [null, 'invDiscountAboveLimit'],
  reasonRequired: [null, 'invDiscountReasonNeeded'],
  discountTooLarge: [null, 'invDiscountTooLarge'],
  empty: [null, 'invEmpty'],
  notDraft: ['invNotDraftTitle', 'invNotDraftText'],
  currencyLocked: [null, 'invCurrencyLockedText'],
  noRate: ['invNoRateTitle', 'invNoRateText'],
  ownLine: [null, 'invOwnLine'],
  lineOfPlan: [null, 'invLineOfPlan'],
  draftExists: [null, 'invDraftExists'],
  device: ['invDeviceTitle', 'invDeviceText'],
  offline: ['invOfflineTitle', 'invOfflineText'],
  failed: [null, 'invFailed'],
} as const;

export function ProblemNote({ problem, onDone }: { problem: Problem; onDone: () => void }) {
  const text = useBillingText();
  // The button pressed may be a screen below the note (a discount on a phone).
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => {
    place.current?.scrollIntoView({ block: 'nearest' });
  }, [problem]);
  // The discount field says these itself (gap 10).
  if (problem.kind === 'aboveLimit' || problem.kind === 'reasonRequired') return null;
  if (problem.kind === 'discountTooLarge' && problem.atField) return null;
  const [title, body] = PROBLEM_WORDS[problem.kind];
  const stale = problem.kind === 'stale';
  return (
    <div ref={place} className="scroll-mt-4">
      <Callout
        tone={stale || problem.kind === 'noRate' ? 'warning' : 'danger'}
        {...(problem.kind === 'offline' ? { icon: 'wifi-slash' as const } : {})}
        data-kind={problem.kind}
        title={title === null ? undefined : text(title)}
        action={
          stale ? (
            <Button size="sm" variant="secondary" onClick={onDone}>
              {text('invShowCurrent')}
            </Button>
          ) : undefined
        }
      >
        {text(body, stale ? { by: problem.by ?? 'none' } : {})}
      </Callout>
    </div>
  );
}

/** Why no new invoice opened, and where an extra service gets its own. */
export function HasIssuedNote({
  session,
  patientId,
  offline,
  onClose,
}: {
  session: SessionView;
  patientId: string;
  offline: boolean;
  onClose: () => void;
}) {
  const text = useBillingText();
  const navigate = useNavigate();
  return (
    <Callout tone="info" data-kind="hasIssued" title={text('invHasIssuedTitle')}>
      {/* On a phone the button is under the words, not beside them. */}
      <span className="flex flex-col items-start gap-2 md:flex-row md:items-center">
        <span className="min-w-0 flex-1">
          {text(offline ? 'invHasIssuedOffline' : 'invHasIssuedText')}
        </span>
        {!offline && session.permissions.includes('patients.view') && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              onClose();
              void navigate({ to: '/patients/$id', params: { id: patientId } });
            }}
          >
            {text('invOpenChart')}
          </Button>
        )}
      </span>
    </Callout>
  );
}
