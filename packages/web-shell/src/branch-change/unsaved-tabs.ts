// Whether another tab of the app holds words that nothing has kept yet (slice B-02-10): asked before the
// device goes to a patient, for the lock reaches every tab. Only «yes» is said, never what it is.
import { holdsUnsaved } from './unsaved.ts';

const CHANNEL = 'shifa-unsaved';
/** This tab: a channel hears what another channel of the same page posts. */
const HERE = crypto.randomUUID();
/** A tab that answers does so at once; one that is asleep holds nothing being typed. */
const WAIT_MS = 400;

interface Message {
  type: 'ask' | 'holds';
  from: string;
}
const read = (data: unknown): Message | null => {
  const { type, from } = (data ?? {}) as Partial<Message>;
  return (type === 'ask' || type === 'holds') && typeof from === 'string' ? { type, from } : null;
};

/** Answers the other tabs while the app is open; returns what ends it. */
export function answerUnsaved(): () => void {
  if (typeof BroadcastChannel !== 'function') return () => undefined;
  const channel = new BroadcastChannel(CHANNEL);
  channel.addEventListener('message', (event: MessageEvent<unknown>) => {
    const said = read(event.data);
    if (said?.type === 'ask' && said.from !== HERE && holdsUnsaved()) {
      channel.postMessage({ type: 'holds', from: HERE } satisfies Message);
    }
  });
  return () => {
    channel.close();
  };
}

export async function otherTabHolds(waitMs = WAIT_MS): Promise<boolean> {
  if (typeof BroadcastChannel !== 'function') return false;
  const channel = new BroadcastChannel(CHANNEL);
  try {
    return await new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => {
        resolve(false);
      }, waitMs);
      channel.addEventListener('message', (event: MessageEvent<unknown>) => {
        const said = read(event.data);
        if (said?.type !== 'holds' || said.from === HERE) return;
        clearTimeout(timer);
        resolve(true);
      });
      channel.postMessage({ type: 'ask', from: HERE } satisfies Message);
    });
  } finally {
    channel.close();
  }
}
