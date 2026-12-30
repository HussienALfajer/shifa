// The alert chips under a chart's header, on every tab (slice A-07-13; `A07Chart`; spec A-07
// criteria 15, 33). A read that failed says so: no chips would read as no alerts.
import { Badge, Button, Callout, SkeletonGroup, SkeletonText } from '@shifa/ui';
import { type Alert, AlertChips } from '../alerts.tsx';
import { useOverdue } from '../charging/overdue.ts';
import { useClinicalText } from '../text.ts';
import { type AlertsRead, RecordDenied } from './data.ts';

export function ChartAlerts({
  read,
  onSelect,
}: {
  read: AlertsRead;
  onSelect: (alert: Alert) => void;
}) {
  const text = useClinicalText();
  const overdue = useOverdue(read.data?.patient ?? {});
  if (read.error instanceof RecordDenied) return null;
  if (read.isPending)
    return (
      <SkeletonGroup label={text('chartAlertsLoading')}>
        <SkeletonText lines={1} />
      </SkeletonGroup>
    );
  return (
    <div data-testid="chart-alerts" className="flex flex-col gap-3">
      {read.isError && (
        <Callout
          tone="warning"
          title={text('chartAlertsFailedTitle')}
          action={
            <Button
              variant="secondary"
              size="sm"
              loading={read.isFetching}
              onClick={() => void read.refetch()}
            >
              {text('retry')}
            </Button>
          }
        >
          {text(read.data === undefined ? 'chartAlertsFailedText' : 'chartAlertsOldText')}
        </Callout>
      )}
      {read.data !== undefined && (
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span aria-hidden="true" className="text-caption font-medium text-text-muted">
            {text('alertsLabel')}
          </span>
          <AlertChips alerts={read.data.alerts} onSelect={onSelect} />
          {overdue.map((words) => (
            <Badge key={words} tone="danger">
              {words}
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
