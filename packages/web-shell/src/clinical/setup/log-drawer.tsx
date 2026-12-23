// «سجل التغييرات» of «الإعدادات السريرية» (slice A-07-15; improvement 22): who changed which range or
// period, when, from what to what, newest first, older ones on request.
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import { Button, Drawer, DrawerContent, EmptyState, SkeletonGroup, SkeletonText } from '@shifa/ui';
import { wallClock } from '../../appointments/time.ts';
import { dateOn } from '../text.ts';
import { plain } from '../vitals/model.ts';
import { type SettingsChange, useSettingsLog } from './data.ts';
import { rangeName, type SetupText, useSetupText } from './text.ts';

const RANGE = 'range:';

function nameOf(text: SetupText, key: string): string {
  if (key === 'unsigned_after_hours') return text('logUnsigned');
  if (key === 'platform_ranges') return text('logPlatform');
  const range = key.startsWith(RANGE) ? rangeName(text, key.slice(RANGE.length)) : null;
  return range ?? text('logOther');
}

function sideOf(text: SetupText, key: string, side: SettingsChange['before']): string {
  if (side.low !== null && side.high !== null) return `${plain(side.low)}–${plain(side.high)}`;
  if (side.value === null) return text('logDefault');
  return key === 'unsigned_after_hours'
    ? text('logHours', { count: Number(side.value) })
    : side.value;
}

function ChangeRow({ change }: { change: SettingsChange }) {
  const text = useSetupText();
  const { key, at, byName } = change;
  return (
    <li className="flex flex-col gap-1 border-t border-border-default py-3 first:border-t-0">
      <b className="text-data leading-body font-semibold">{nameOf(text, key)}</b>
      <span className="text-data leading-body">
        {text('logChange', {
          before: sideOf(text, key, change.before),
          after: sideOf(text, key, change.after),
        })}
      </span>
      <span className="text-caption leading-body text-text-muted">
        {`${byName ?? text('logLeft')} · ${dateOn(at, DEFAULT_TIME_ZONE)} ${wallClock(at, DEFAULT_TIME_ZONE)}`}
      </span>
    </li>
  );
}

function LogBody({ tenantId }: { tenantId: string }) {
  const text = useSetupText();
  const read = useSettingsLog(tenantId);
  if (read.isPending)
    return (
      <SkeletonGroup label={text('logLoading')}>
        <SkeletonText lines={6} />
      </SkeletonGroup>
    );
  if (read.data === undefined)
    return (
      <EmptyState
        icon="warning"
        headingLevel={3}
        title={text('logFailed')}
        description={text('failedText')}
        actions={
          <Button variant="primary" onClick={() => void read.refetch()}>
            {text('retry')}
          </Button>
        }
      />
    );
  const items = read.data.pages.flatMap((page) => page.items);
  if (items.length === 0)
    return <p className="m-0 text-data leading-body text-text-muted">{text('logNone')}</p>;
  return (
    <>
      <ul className="m-0 flex list-none flex-col p-0">
        {items.map((change) => (
          <ChangeRow key={change.id} change={change} />
        ))}
      </ul>
      {read.isFetchNextPageError && (
        <p role="alert" className="m-0 text-caption leading-body text-status-danger-fg">
          {text('logFailed')}
        </p>
      )}
      {read.hasNextPage && (
        <Button
          variant="secondary"
          className="self-start"
          loading={read.isFetchingNextPage}
          onClick={() => void read.fetchNextPage()}
        >
          {text('logMore')}
        </Button>
      )}
    </>
  );
}

export function LogDrawer({ tenantId, onClose }: { tenantId: string; onClose: () => void }) {
  const text = useSetupText();
  return (
    <Drawer
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DrawerContent
        title={text('log')}
        description={text('logText')}
        closeLabel={text('close')}
        data-testid="settings-log"
      >
        <LogBody tenantId={tenantId} />
      </DrawerContent>
    </Drawer>
  );
}
