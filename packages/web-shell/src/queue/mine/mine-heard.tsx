// Whether the doctor's call was heard, on «دوري» (slice A-10-04; spec A-10 criteria 22, 32; drawing
// `A10MyQueue`): a quiet word when a screen said it, else the notice with its cause and «إعادة نداء
// 13». The answer names no screen: reception holds them, and sees the alert at the same time.
import { CallConfirm, SoundState } from '@shifa/ui';
import { wallClock } from '../../appointments/time.ts';
import type { QueueCard } from '../data.ts';
import { heardOf, unheardOf } from '../heard.ts';
import { useQueueText } from '../text.ts';
import { useMyQueueText } from './text.ts';

const CAUSE = {
  offline: 'unheardOffline',
  blocked: 'unheardBlocked',
  no_answer: 'unheardNoAnswer',
} as const;

export function CallHeard({
  card,
  now,
  timeZone,
  busy,
  onRecall,
}: {
  card: QueueCard;
  now: number;
  timeZone: string;
  busy: boolean;
  onRecall: () => void;
}) {
  const text = useMyQueueText();
  const words = useQueueText();
  const heard = heardOf(card);
  if (heard) {
    return (
      <div className="flex">
        <SoundState
          state="on"
          label={
            heard.again
              ? text('heardAgain')
              : text('heard', { time: wallClock(heard.at, timeZone) })
          }
        />
      </div>
    );
  }
  const unheard = unheardOf(card, now);
  if (!unheard) return null;
  const why = text(CAUSE[unheard.cause ?? 'no_answer']);
  return (
    <CallConfirm
      text={unheard.again ? `${text('unheardAgain')} ${why}` : why}
      actionSize="md"
      recall={{
        label: words('recallNumber', { number: unheard.number }),
        onClick: onRecall,
        loading: busy,
      }}
    />
  );
}
