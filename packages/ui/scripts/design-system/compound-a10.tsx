// The voice-calling components of A-10 as the design-system bundle offers them: their callbacks are
// kept inside, so that a canvas gives data only. Listening is silent here: the button runs for the
// clip's length and comes back by itself.
import { useEffect, useState } from 'react';
import {
  type CallConfirmProps,
  CallConfirm as CodeCallConfirm,
  PlayButton as CodePlayButton,
  type PlayButtonProps,
} from '../../src/index.ts';

export function PlayButton({
  playing = false,
  durationMs = 2400,
  ...rest
}: Omit<PlayButtonProps, 'playing' | 'onPlay' | 'onStop' | 'className'> & { playing?: boolean }) {
  const [on, setOn] = useState(playing);
  useEffect(() => {
    if (!on) return undefined;
    const timer = setTimeout(() => {
      setOn(false);
    }, durationMs);
    return () => {
      clearTimeout(timer);
    };
  }, [on, durationMs]);
  return (
    <CodePlayButton
      {...rest}
      durationMs={durationMs}
      playing={on}
      onPlay={() => {
        setOn(true);
      }}
      onStop={() => {
        setOn(false);
      }}
    />
  );
}

export function CallConfirm({
  recallLabel,
  ...rest
}: Omit<CallConfirmProps, 'recall' | 'className'> & { recallLabel?: string }) {
  return (
    <CodeCallConfirm
      {...rest}
      recall={
        recallLabel === undefined ? undefined : { label: recallLabel, onClick: () => undefined }
      }
    />
  );
}
