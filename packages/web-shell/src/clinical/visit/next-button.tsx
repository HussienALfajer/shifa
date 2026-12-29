// «التالي: 15» in the visit (slice A-07-11; `A07Visit`, improvement 2 of A-07-01): the same press as
// on «دوري», while this visit's patient is the one in the doctor's room. What is typed is saved
// first; then the next patient's visit opens, or «دوري» when nobody waits.
import { Button, useToast } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { type ReactNode, useMemo, useState } from 'react';
import { useCallNext, useNextLabel } from '../../queue/mine/call-next.tsx';
import { mineKey, mineStore, useQueueMine } from '../../queue/mine/mine-data.ts';
import { useBoard } from '../../queue/use-board.ts';
import { useRefetchOnSignal } from '../../realtime/index.ts';
import type { SessionView } from '../../session.ts';
import type { Visit } from '../data.ts';
import { useClinicalText } from '../text.ts';

/** Whose queue it can be: the visit's own doctor, who calls. */
const calls = (session: SessionView | undefined, visit: Visit) =>
  visit.own &&
  visit.appointment !== null &&
  session?.support === null &&
  session.permissions.includes('queue.call');

/** The button and its question; null when this patient is not the one in the room. */
export function useNext({
  tenantId,
  visit,
  flush,
  session,
  online,
}: {
  tenantId: string;
  visit: Visit;
  /** Sends what was written here; false when some of it did not arrive. */
  flush: () => Promise<boolean>;
  session: SessionView | undefined;
  online: boolean;
}): ReactNode {
  const text = useClinicalText();
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const labelOf = useNextLabel();
  // No clinic: nothing is asked for whoever does not call.
  const asked = calls(session, visit) ? tenantId : '';
  const { branchId } = visit;
  const key = useMemo(() => mineKey(asked, branchId), [asked, branchId]);
  const store = useMemo(() => mineStore(queryClient, key), [queryClient, key]);
  const read = useQueueMine(asked, branchId);
  const card = read.data?.mine.card ?? null;
  useRefetchOnSignal(key, {
    versionOf: (queueId) => (card?.queueId === queueId ? card.version : undefined),
  });
  const board = useBoard(asked, card ? card.queueId : '', store);
  const [saving, setSaving] = useState(false);
  const next = useCallNext({
    board,
    queryKey: key,
    onCalled: (after) => {
      const open = after.inRoom?.visit;
      void (open
        ? navigate({ to: '/visits/$id', params: { id: open.id } })
        : navigate({ to: '/queue/mine', search: { branchId } }));
    },
  });
  const here =
    read.data !== undefined &&
    card !== null &&
    card.state !== 'ended' &&
    card.inRoom?.appointmentId === visit.appointment?.id;
  // The question outlives the button: the press itself moves the card.
  if (!here) return next.question;
  const notice = board.notices[card.queueId];
  const press = async () => {
    setSaving(true);
    const saved = await flush();
    setSaving(false);
    if (saved) next.press(read.data, card);
    else toast.show({ type: 'warning', title: text('nextUnsaved') });
  };
  return (
    <>
      <Button
        variant="secondary"
        size="lg"
        endIcon="arrow-forward"
        loading={saving || board.busy.has(card.queueId)}
        disabled={!online}
        onClick={press}
      >
        {labelOf(card)}
      </Button>
      {notice !== undefined && (
        <span role="status" className="text-data leading-body">
          {notice}
        </span>
      )}
      {next.question}
    </>
  );
}
