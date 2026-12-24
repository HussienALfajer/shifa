// The messaging components of A-09 as the design-system bundle offers them: their callbacks are kept
// inside, so that a canvas gives data only. «افتح واتساب» opens nothing here; it asks «هل أُرسلت؟»,
// and the answer brings the row back.
import { useState } from 'react';
import { MessageTaskRow as CodeMessageTaskRow, type MessageTaskRowProps } from '../../src/index.ts';

export function MessageTaskRow({
  state = 'idle',
  dismissible = false,
  ...rest
}: Pick<MessageTaskRowProps, 'task' | 'state' | 'offline' | 'callHref' | 'disabled'> & {
  dismissible?: boolean;
}) {
  const [now, setNow] = useState(state);
  const back = () => {
    setNow(state === 'asking' || state === 'taken' ? 'idle' : state);
  };
  return (
    <CodeMessageTaskRow
      {...rest}
      state={now}
      onOpen={() => {
        setNow('asking');
      }}
      onDone={back}
      onNotSent={back}
      onTakeOver={back}
      {...(dismissible ? { onDismiss: back } : {})}
    />
  );
}
