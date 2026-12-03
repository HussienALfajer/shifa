// The screens strip of «الدور اليوم» (slice A-05-11; G12, I9; contract rows «Screens strip» and
// «Test a screen»): each waiting-room screen of the branch with its state in words («متصلة»,
// «تحديث كل 15 ث», «غير متصلة · 08:55») and its last call; «اختبار الشاشة» shows «اختبار» on the
// TV for 3 s (not in a read-only board). First the tier-1 window of this PC (A-05-12's
// `/tv?local=`): «مفتوحة» while its hellos come, else «مغلقة», with «فتح الشاشة» and its test.
import { Badge, type BadgeTone, Button } from '@shifa/ui';
import { wallClock } from '../appointments/time.ts';
import {
  openLocalScreen,
  postLocalScreenTest,
  useLocalScreenOpen,
} from '../waiting/local-screen.tsx';
import { QUEUE_LIMITS, type QueueScreen } from './data.ts';
import type { Board } from './use-board.ts';

const TONE: Record<QueueScreen['status'], BadgeTone> = {
  online: 'success',
  polling: 'warning',
  offline: 'neutral',
};

/** The tier-1 window on this PC (criterion 18, G12). */
function LocalScreenRow({
  branchId,
  board,
  readOnly,
}: {
  branchId: string;
  board: Board;
  readOnly: boolean;
}) {
  const { text, toast } = board;
  const open = useLocalScreenOpen(branchId);
  const name = text('localScreen');
  return (
    <li className="flex flex-wrap items-center gap-2 text-data">
      <span className="font-medium">{name}</span>
      <Badge tone={open ? 'success' : 'neutral'}>{text(open ? 'localOpen' : 'localClosed')}</Badge>
      {!readOnly && (
        <>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              openLocalScreen(branchId);
            }}
          >
            {text('localOpenButton')}
          </Button>
          {open && (
            <Button
              variant="ghost"
              size="sm"
              aria-label={text('screenTestFor', { name })}
              onClick={() => {
                postLocalScreenTest(branchId);
                toast.show({ title: text('screenTestSent', { name }) });
              }}
            >
              {text('screenTest')}
            </Button>
          )}
        </>
      )}
    </li>
  );
}

export function ScreensStrip({
  screens,
  timeZone,
  branchId,
  board,
  readOnly,
}: {
  screens: readonly QueueScreen[];
  timeZone: string;
  branchId: string;
  board: Board;
  readOnly: boolean;
}) {
  const { text, writes, toast } = board;
  const state = (s: QueueScreen) =>
    s.status === 'online'
      ? text('screenOnline')
      : s.status === 'polling'
        ? text('screenPolling', { seconds: QUEUE_LIMITS.pollSeconds })
        : s.lastSeenAt
          ? text('screenOfflineAt', { time: wallClock(s.lastSeenAt, timeZone) })
          : text('screenOffline');
  const test = async (s: QueueScreen) => {
    const result = await writes.testScreen(s.id);
    if (result.kind === 'ok') toast.show({ title: text('screenTestSent', { name: s.name }) });
    else if (result.kind === 'refused' && result.code === 'screen_offline') {
      toast.show({ title: text('screenOfflineNow', { name: s.name }), type: 'warning' });
    } else board.refused('', result);
  };
  return (
    <section
      data-testid="queue-screens"
      aria-label={text('screensTitle')}
      className="flex flex-col gap-2 rounded-surface border border-border-default bg-bg-surface px-4 py-3"
    >
      <h2 className="m-0 text-data font-semibold">{text('screensTitle')}</h2>
      <ul className="m-0 flex list-none flex-wrap gap-x-6 gap-y-2 p-0">
        <LocalScreenRow branchId={branchId} board={board} readOnly={readOnly} />
        {screens.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center gap-2 text-data">
            <span className="font-medium">{s.name}</span>
            <Badge tone={TONE[s.status]}>{state(s)}</Badge>
            {s.lastCall && (
              <span className="text-caption text-text-muted">
                {text('screenLastCall', {
                  number: s.lastCall.number,
                  time: wallClock(s.lastCall.at, timeZone),
                })}
              </span>
            )}
            {!readOnly && (
              <Button
                variant="ghost"
                size="sm"
                aria-label={text('screenTestFor', { name: s.name })}
                onClick={() => void test(s)}
              >
                {text('screenTest')}
              </Button>
            )}
          </li>
        ))}
      </ul>
      {screens.length === 0 && <p className="m-0 text-data text-text-muted">{text('noScreens')}</p>}
    </section>
  );
}
