// One line of what the device keeps (slice A-07-16): what it is, that it waits, or why it stopped,
// with «إعادة المحاولة» and its removal. Used on the visit's cards and in the top bar's tray.
import type { ClinicalKey } from '@shifa/i18n';
import { Badge, Button, Icon, IconButton } from '@shifa/ui';
import type { ReactNode } from 'react';
import { useClinicalText } from '../text.ts';

const PROBLEM: Readonly<Record<string, ClinicalKey>> = {
  conflict: 'keptConflict',
  visit_signed: 'keptSigned',
  duplicate_diagnosis: 'keptDuplicate',
  diagnosis_limit: 'keptLimit',
  taken_at: 'keptClock',
  appointment_not_arrived: 'keptAppointment',
  vital_implausible: 'keptImplausible',
  not_found: 'keptMissing',
  forbidden: 'keptMissing',
  draft_changed: 'keptDraftChanged',
  draft_closed: 'keptDraftClosed',
  draft_incomplete: 'keptDraftIncomplete',
};
/** Of what was recorded on the teeth. */
const TEETH_PROBLEM: Readonly<Record<string, ClinicalKey>> = {
  conflict: 'keptTeethConflict',
  refused: 'keptTeethRefused',
  visit_signed: 'keptTeethSigned',
};
/** The same row again would only hear the same. */
const FINAL = new Set([
  'visit_signed',
  'duplicate_diagnosis',
  'taken_at',
  'vital_implausible',
  'draft_changed',
  'draft_closed',
  'draft_incomplete',
  'draft_refused',
]);

export function KeptRow({
  name,
  problem,
  teeth = false,
  children,
  onRetry,
  onRemove,
}: {
  /** What it is, in words, for the buttons' labels. */
  name: string;
  problem: string | null;
  teeth?: boolean;
  children: ReactNode;
  onRetry?: (() => void) | undefined;
  /** Asks first (`useKeptRemoval`). */
  onRemove?: (() => void) | undefined;
}) {
  const text = useClinicalText();
  return (
    <li
      data-testid="kept-row"
      data-problem={problem ?? undefined}
      className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border-default py-2 first:border-t-0"
    >
      <span className="flex min-w-0 flex-1 basis-(--shifa-width-37-5) flex-col gap-1">
        {children}
        {problem === null ? (
          <span>
            <Badge tone="neutral" icon="wifi-slash">
              {text('keptWaits')}
            </Badge>
          </span>
        ) : (
          <span className="flex items-start gap-1 text-caption leading-body text-status-danger-fg">
            <Icon name="warning" />
            <span>
              {text(
                (teeth ? TEETH_PROBLEM[problem] : undefined) ?? PROBLEM[problem] ?? 'keptRefused',
              )}
            </span>
          </span>
        )}
      </span>
      {problem !== null && !FINAL.has(problem) && !(teeth && problem === 'refused') && onRetry && (
        <Button variant="ghost" size="sm" onClick={onRetry}>
          {text('retry')}
        </Button>
      )}
      {onRemove && (
        <IconButton
          icon="trash"
          variant="ghost"
          size="sm"
          label={text('keptRemoveOf', { name })}
          onClick={onRemove}
        />
      )}
    </li>
  );
}
