// The scheduling settings' shared notices (slice A-04-08 part 0): the outcome of a write as one
// Callout — saved (with the bookings sent to or returned from «مواعيد تحتاج نقلاً» and a link to
// that list), someone else's change (`stale`, who and when, with a reload), no connection
// (nothing saved, nothing queued), another refusal.
import { Button, Callout } from '@shifa/ui';
import { useNavigate } from '@tanstack/react-router';
import { clockIn } from './format.ts';
import type { Failure } from './outcome.ts';
import { useSchedulingText } from './text.ts';

/** A-04-07's «مواعيد تحتاج نقلاً» page. */
export const NEEDS_MOVING_PATH = '/appointments/needs-moving';

export function NeedsMovingLink({ count }: { count: number }) {
  const text = useSchedulingText();
  const navigate = useNavigate();
  return (
    <Button size="sm" variant="secondary" onClick={() => void navigate({ to: NEEDS_MOVING_PATH })}>
      {text('showMoved', { count })}
    </Button>
  );
}

/** A failed write's Callout; `onReload` reads the record again after a `stale`. */
export function FailureNotice({
  failure,
  onReload,
  timeZone,
}: {
  failure: Failure;
  onReload: () => void;
  /** The branch's zone, for the time of someone else's change. */
  timeZone: string;
}) {
  const text = useSchedulingText();
  if (failure.kind === 'offline') {
    return (
      <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')} data-notice="offline">
        {text('offlineText')}
      </Callout>
    );
  }
  if (failure.kind === 'stale') {
    // In the branch's zone, never the device's (criterion 1).
    const time = failure.at ? clockIn(timeZone, Date.parse(failure.at)) : '';
    return (
      <Callout
        tone="warning"
        title={text('staleTitle')}
        data-notice="stale"
        action={
          <Button size="sm" variant="secondary" onClick={onReload}>
            {text('reload')}
          </Button>
        }
      >
        {failure.name ? text('staleBy', { name: failure.name, time }) : text('staleText')}
      </Callout>
    );
  }
  if (failure.kind === 'overlap') {
    const o = failure.overlap;
    return (
      <Callout tone="danger" title={text('extraOverlapTitle')} data-notice="overlap">
        {text('extraOverlapText', {
          range: `${o.otherStart}–${o.otherEnd}`,
          branch: o.otherBranchName,
        })}
      </Callout>
    );
  }
  if (failure.kind === 'refused' && failure.code === 'exception_past') {
    return (
      <Callout
        tone="warning"
        title={text('pastTitle')}
        data-notice="past"
        action={
          <Button size="sm" variant="secondary" onClick={onReload}>
            {text('reload')}
          </Button>
        }
      >
        {text('pastText')}
      </Callout>
    );
  }
  if (failure.kind === 'refused' && failure.code === 'forbidden') {
    return (
      <Callout tone="danger" title={text('forbiddenTitle')} data-notice="forbidden">
        {text('forbiddenText')}
      </Callout>
    );
  }
  return (
    <Callout tone="danger" title={text('failedTitle')} data-notice="failed">
      {text('failedText')}
    </Callout>
  );
}
