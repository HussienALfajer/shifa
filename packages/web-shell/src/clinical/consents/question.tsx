// The question of «تم اليوم» where the consent is not in order (slice B-02-10; spec B-02c criteria 12, 13;
// design/screens/dental-plans/warn, warn-refused, warn-withdrawn, warn-old, warn-offline): it tells how it
// stands, offers to sign now, and never stops the work.
import { useState } from 'react';
import { Ask, Line } from '../plans/ask.tsx';
import type { StandsWords } from './stands.ts';
import type { ConsentsText } from './text.ts';

export function ConsentQuestion({
  stands: { title, about, kept },
  text,
  isDone,
  signs,
  isOffline,
  onSign,
  onPrint,
  onGoOn,
  onClose,
}: {
  stands: StandsWords;
  text: ConsentsText;
  /** It is on the teeth already, and only its day is told: it is recorded, and signed for after. */
  isDone: boolean;
  /** The member may start a consent; `asking`: that is being read. */
  signs: boolean | 'asking';
  isOffline: boolean;
  onSign: () => void;
  /** Without a connection: false, nothing is here to be printed. */
  onPrint: () => Promise<boolean>;
  onGoOn: () => void;
  /** Nothing is recorded. */
  onClose: () => void;
}) {
  const [printed, setPrinted] = useState<'no' | 'busy' | 'none' | 'done'>('no');
  const isAsking = signs === 'asking' && !isOffline;
  const okOf = (): string | undefined => {
    if (isOffline) return text('askPrintBlank');
    if (signs === false) return undefined;
    return text(isDone ? 'askSaveAndSign' : 'signNow');
  };
  const print = async () => {
    setPrinted('busy');
    setPrinted((await onPrint()) ? 'done' : 'none');
  };
  return (
    <Ask
      title={title}
      about={about}
      ok={okOf()}
      off={printed === 'none'}
      busy={printed === 'busy'}
      okBusy={isAsking}
      onOk={isOffline ? () => void print() : onSign}
      no={text('askGoOn')}
      onNo={onGoOn}
      onClose={onClose}
      text={text}
    >
      <Line icon="info">
        {isDone && signs !== false && !isOffline
          ? text('askDoneText', { kept })
          : text('askAlways', { kept })}
      </Line>
      {printed === 'none' && (
        <p role="status" className="m-0 text-caption leading-body text-status-warning-fg">
          {text('askNoBlank')}
        </p>
      )}
    </Ask>
  );
}
