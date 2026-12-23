// The owner's «بانتظار التوقيع في العيادة» (slice A-07-12; `A07Unsigned` state `owner`; gap 13): how many
// each doctor has past the clinic's hours and how old the oldest is, those who left too. Never a
// patient's name, and nobody signs for another.
import { Badge, Button, Callout, SkeletonGroup, SkeletonText } from '@shifa/ui';
import { Nothing, Panel } from '../panel.tsx';
import { useClinicalText } from '../text.ts';
import { ageWords, useUnsignedByDoctor } from './data.ts';

export function ByDoctor({ tenantId }: { tenantId: string }) {
  const text = useClinicalText();
  const read = useUnsignedByDoctor(tenantId, true);
  const doctors = read.data?.doctors ?? [];
  const total = doctors.reduce((sum, d) => sum + d.count, 0);
  return (
    <Panel
      data-testid="unsigned-by-doctor"
      title={text('unsignedByDoctor')}
      caption={text('unsignedByDoctorText')}
    >
      {read.isPending && (
        <SkeletonGroup label={text('unsignedLoading')}>
          <SkeletonText lines={3} />
        </SkeletonGroup>
      )}
      {read.isError && (
        <Callout
          tone="danger"
          title={text('unsignedFailed')}
          action={
            <Button variant="secondary" size="sm" onClick={() => void read.refetch()}>
              {text('retry')}
            </Button>
          }
        >
          {text('failedText')}
        </Callout>
      )}
      {read.data !== undefined && (
        <>
          {total > 0 && (
            <p className="m-0 text-data leading-body">
              {text('unsignedOwnerSub', { count: total, hours: read.data.afterHours })}
            </p>
          )}
          {doctors.length === 0 ? (
            <Nothing>{text('unsignedByDoctorNone')}</Nothing>
          ) : (
            <ul className="m-0 flex list-none flex-col p-0">
              {doctors.map((d) => (
                <li
                  key={d.memberId}
                  className="flex flex-wrap items-center gap-3 border-t border-border-default py-3 first:border-t-0"
                >
                  <span className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-data leading-body">
                    <b>{d.name}</b>
                    {!d.active && <Badge tone="neutral">{text('unsignedLeft')}</Badge>}
                  </span>
                  <span className="text-caption leading-body text-text-muted">
                    {text('unsignedOldest', { age: ageWords(text, d.oldestHours) })}
                  </span>
                  <Badge tone={d.active ? 'warning' : 'neutral'}>
                    {text('unsignedTabCount', { count: d.count })}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
          {doctors.some((d) => !d.active) && (
            <Callout tone="info" title={text('unsignedLeftTitle')}>
              {text('unsignedLeftText')}
            </Callout>
          )}
        </>
      )}
    </Panel>
  );
}
