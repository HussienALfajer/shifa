// «سُجّل التأخير دون اتصال» over its card (slice A-09-06; contract, `A09Delay` "Offline"): once the delay
// recorded without a network is on the server and still stands untold, who may send is offered to
// tell the patients, from the dialog, with its own minutes and a fresh audience.
import { Button, Callout } from '@shifa/ui';
import { useSignedIn } from '../account/data.ts';
import { isSupport } from '../guard.ts';
import { sendsMessages } from '../messaging/reception-data.ts';
import type { QueueCard } from './data.ts';
import { useQueueText } from './text.ts';
import { untoldDelays, useUntoldDelay } from './untold-delays.ts';
import type { Board } from './use-board.ts';

export function UntoldDelay({
  card,
  board,
  onTell,
}: {
  card: QueueCard;
  board: Board;
  onTell: () => void;
}) {
  const text = useQueueText();
  const session = useSignedIn();
  const tenantId = session?.tenantId ?? '';
  const marked = useUntoldDelay(tenantId, card.queueId, card.delay?.minutes ?? null);
  const { delay } = card;
  const { online, queue } = board.offline;
  if (!marked || !online || queue?.queueing() === true) return null;
  if (!sendsMessages(session) || isSupport(session)) return null;
  if (delay === null || delay.started || delay.told !== null) return null;
  return (
    <Callout
      tone="warning"
      data-testid="untold-delay"
      action={
        <div className="flex flex-wrap gap-2">
          <Button size="sm" startIcon="share" onClick={onTell}>
            {text('delayOfferTell')}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              untoldDelays.remove(tenantId, card.queueId);
            }}
          >
            {text('delayOfferNo')}
          </Button>
        </div>
      }
    >
      {text('delayOffer')}
    </Callout>
  );
}
