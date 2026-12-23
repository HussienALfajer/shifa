// The upload tray in the top bar (slice A-07-14; drawing `A07Attach`, state `background`; gap 22,
// improvement 17): what is on its way or waits on this device, from any page; pressed, its files
// with «أعد المحاولة» and removal, since the dialog they came from is closed.
import { Icon, Popover, PopoverContent, PopoverTrigger } from '@shifa/ui';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { useIsPhone } from '../../auth/media.ts';
import { useClinicalText } from '../text.ts';
import { progressOf } from './queue-view.ts';
import { QueueRow } from './rows.tsx';
import { useUploads } from './uploads.tsx';

export function UploadTray() {
  const text = useClinicalText();
  const online = useOnline();
  const phone = useIsPhone();
  const { queue, view } = useUploads();
  if (queue === null || view.files.length === 0) return null;
  const { percent, total, current, waiting, failed } = progressOf(view.files);
  const moving = waiting > 0;
  const words = !moving
    ? text('uploadTrayFailed', { count: failed })
    : online
      ? text('uploadTrayMoving', {
          current: String(current),
          total: String(total),
          percent: String(percent),
        })
      : text('uploadTrayWaiting', { count: waiting });
  const short = moving ? (online ? `${String(percent)}%` : String(waiting)) : String(failed);
  const charts = [...new Map(view.files.map((f) => [f.file.patientId, f.file.patientName]))];
  return (
    <Popover>
      <PopoverTrigger
        variant="ghost"
        startIcon={!moving ? 'warning' : online ? 'cloud-check' : 'wifi-slash'}
        className="h-(--shifa-size-control-sm) shrink-0 rounded-pill border border-border-default px-3 text-data tabular-nums"
      >
        {phone ? (
          <>
            <span aria-hidden="true">{short}</span>
            <span className="sr-only">{words}</span>
          </>
        ) : (
          words
        )}
      </PopoverTrigger>
      <PopoverContent title={text('uploadTray')} className="w-(--shifa-size-dialog)">
        {!online && moving && (
          <p className="m-0 flex items-start gap-2 text-caption leading-body text-text-muted">
            <Icon name="wifi-slash" />
            <span>
              <b>{text('uploadOffline')}</b> {text('uploadOfflineText')}
            </span>
          </p>
        )}
        {charts.map(([patientId, name]) => (
          <section key={patientId} aria-label={name} className="flex flex-col gap-2">
            <h3 className="m-0 text-caption font-medium text-text-muted">
              {text('uploadTrayFor', { name })}
            </h3>
            {view.files
              .filter((f) => f.file.patientId === patientId)
              .map((row) => (
                <QueueRow
                  key={row.file.id}
                  view={row}
                  onRetry={() => void queue.retry(row.file.id)}
                  onRemove={() => void queue.remove(row.file.id)}
                />
              ))}
          </section>
        ))}
      </PopoverContent>
    </Popover>
  );
}
