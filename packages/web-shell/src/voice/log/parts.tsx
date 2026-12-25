// What stands around the calls of «سجل النداءات» (slice A-10-05; drawing `A10CallLog`): the day's totals,
// the filters, the words where no call is, and the next page.
import type { CallLogSummary } from '@shifa/contracts';
import { Button, Card, Checkbox, EmptyState, Select } from '@shifa/ui';
import { useEffect, useRef } from 'react';
import { useVoiceText } from '../text.ts';

const ALL = 'all';

export function Totals({
  totals,
  voiceEnabled,
}: {
  totals: CallLogSummary;
  voiceEnabled: boolean;
}) {
  const text = useVoiceText();
  const shown = [
    { id: 'calls', count: totals.calls, label: text('logCalls') },
    ...(voiceEnabled
      ? [
          { id: 'heard', count: totals.heard, label: text('logHeard') },
          { id: 'unheard', count: totals.unheard, label: text('logUnheard') },
        ]
      : []),
    { id: 'recalls', count: totals.recalls, label: text('logRecalls') },
  ];
  return (
    <dl
      aria-label={text('logTotals')}
      data-testid="call-totals"
      className="m-0 grid grid-cols-2 gap-3 md:grid-cols-4"
    >
      {shown.map(({ id, count, label }) => (
        <div
          key={id}
          data-total={id}
          className="flex flex-col-reverse justify-end gap-1 rounded-surface border border-border-default bg-bg-surface px-4 py-3"
        >
          <dt className="text-caption leading-body text-text-muted">{label}</dt>
          <dd className="m-0 text-heading-md leading-heading font-semibold tabular-nums">
            {count}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function Filters({
  doctors,
  doctor,
  onDoctor,
  unheard,
  onUnheard,
}: {
  /** Null on a doctor's own log. */
  doctors: { value: string; label: string }[] | null;
  doctor: string | null;
  onDoctor: (doctor: string | null) => void;
  /** Null where nothing is heard: the branch does not call by voice. */
  unheard: boolean | null;
  onUnheard: (unheard: boolean) => void;
}) {
  const text = useVoiceText();
  return (
    <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
      {doctors !== null && (
        <Select
          className="w-(--shifa-width-60) max-w-full"
          label={text('logDoctor')}
          value={doctors.some((d) => d.value === doctor) ? doctor : ALL}
          items={[{ value: ALL, label: text('logAllDoctors') }, ...doctors]}
          onValueChange={(value) => {
            onDoctor(value === ALL ? null : value);
          }}
        />
      )}
      {unheard !== null && (
        <Checkbox checked={unheard} onCheckedChange={onUnheard}>
          {text('logOnlyUnheard')}
        </Checkbox>
      )}
      <span className="ms-auto text-caption leading-body text-text-muted">{text('logOrder')}</span>
    </div>
  );
}

export function NoCalls({ unheard, ofOne }: { unheard: boolean; ofOne: boolean }) {
  const text = useVoiceText();
  const [title, words] = unheard
    ? (['logAllHeardTitle', 'logAllHeardText'] as const)
    : ofOne
      ? (['logNoMatchTitle', 'logNoMatchText'] as const)
      : (['logNoneTitle', 'logNoneText'] as const);
  return (
    <Card className="p-(--shifa-card-padding)">
      <EmptyState art="jasmine" headingLevel={2} title={text(title)} description={text(words)} />
    </Card>
  );
}

/** The next page, once its button comes into sight or is pressed. */
export function More({
  shown,
  total,
  busy,
  failed,
  onMore,
}: {
  shown: number;
  total: number;
  busy: boolean;
  /** Then only by a press: not again and again by itself. */
  failed: boolean;
  onMore: () => void;
}) {
  const text = useVoiceText();
  const foot = useRef<HTMLDivElement>(null);
  const more = useRef(onMore);
  more.current = onMore;
  useEffect(() => {
    if (busy || failed || foot.current === null || typeof IntersectionObserver !== 'function')
      return undefined;
    const observer = new IntersectionObserver((seen) => {
      if (seen.some((s) => s.isIntersecting)) more.current();
    });
    observer.observe(foot.current);
    return () => {
      observer.disconnect();
    };
  }, [busy, failed]);
  return (
    <div ref={foot} className="flex flex-wrap items-center gap-3">
      <span className="text-caption leading-body text-text-muted">
        {text('logShown', { shown, total })}
      </span>
      <Button variant="secondary" size="sm" loading={busy} onClick={onMore}>
        {text('logMore')}
      </Button>
    </div>
  );
}
