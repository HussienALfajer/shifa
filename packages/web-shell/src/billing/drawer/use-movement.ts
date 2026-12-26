// The drawer's cash writes, each once (audit BIL-3; spec A-06 criterion 23): an expense, a safe
// deposit's currencies and a float adjustment carry a `commandId` made when they are first sent and
// kept until they are answered. After a lost answer the same requests go again, never new ones: they
// are held here beside the page, so a dialog closed and opened again shows what was sent and sends
// that. A refusal wrote nothing, so it frees the form for another try.
import { useState } from 'react';
import type { BillingFailure, BillingOutcome } from '../errors.ts';
import { type Command, newCommand } from '../invoice-data.ts';

const unanswered = new Map<string, readonly unknown[]>();

/** `key` names the form and its session. */
export function useMovements<B, T>(
  key: string,
  write: (body: Command & B) => Promise<BillingOutcome<T>>,
) {
  type Sent = Command & B;
  // What an earlier form of this session left unanswered: only this hook writes the map.
  const [kept, setKept] = useState(() => (unanswered.get(key) ?? []) as readonly Sent[]);
  const [failure, setFailure] = useState<BillingFailure | null>(
    kept.length > 0 ? { kind: 'offline' } : null,
  );
  const [busy, setBusy] = useState(false);
  const keep = (rest: readonly Sent[]) => {
    if (rest.length > 0) unanswered.set(key, rest);
    else unanswered.delete(key);
    setKept(rest);
  };
  return {
    /** The requests with no answer yet: a form that opens on them starts with what they say. */
    kept,
    failure,
    busy,
    /** An answer was lost: the button sends the same requests again. */
    lost: !busy && kept.length > 0,
    /** The fields say what was sent, so they stay as they are until it is answered. */
    locked: busy || kept.length > 0,
    /** Sends the kept requests, or else these, in order; `saved` follows each one written. */
    send: async (bodies: readonly B[], saved: (body: Sent, answer: T, left: number) => void) => {
      let rest = kept.length > 0 ? kept : bodies.map((b): Sent => ({ ...newCommand(), ...b }));
      setBusy(true);
      setFailure(null);
      keep(rest);
      for (let next = rest[0]; next !== undefined; next = rest[0]) {
        const outcome = await write(next);
        if (!outcome.ok) {
          if (outcome.failure.kind !== 'offline') keep([]);
          setFailure(outcome.failure);
          break;
        }
        rest = rest.slice(1);
        keep(rest);
        saved(next, outcome.data, rest.length);
      }
      setBusy(false);
    },
  };
}
