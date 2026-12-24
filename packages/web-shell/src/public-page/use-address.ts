// The address the owner types for the clinic's page (slice A-11a-03; spec A-11a criterion 7): its
// shape is said at once, whether it is free after a pause; a taken one brings up to two names near it
// that the server says are free. Publishing decides again, so a check that failed holds nothing back.
import { addressProblem, cleanAddress, PUBLIC_RULES } from '@shifa/contracts';
import { useEffect, useState } from 'react';
import { useShell } from '../providers.tsx';

const PAUSE_MS = 450;
/** Tried in turn after a taken name, until two are free. */
const ENDINGS = ['clinic', 'medical', 'center', 'care'];

export type AddressState =
  | 'empty'
  | 'shape'
  | 'reserved'
  | 'checking'
  | 'free'
  | 'taken'
  /** The server could not be asked. */
  | 'unknown';

export function useAddress(initial: string) {
  const { shell } = useShell();
  const [typed, setTyped] = useState(initial);
  const [answer, setAnswer] = useState<{ address: string; state: AddressState } | null>(null);
  const [near, setNear] = useState<{ of: string; names: string[] } | null>(null);
  const address = cleanAddress(typed);
  const local: AddressState | null = address === '' ? 'empty' : addressProblem(address);
  const state = local ?? (answer?.address === address ? answer.state : 'checking');

  useEffect(() => {
    if (local !== null) return;
    const run = new AbortController();
    const { signal } = run;
    const ask = async (name: string) => {
      const { data } = await shell.api.POST('/public-page/address/check', {
        body: { address: name },
        signal,
      });
      if (!data) throw new Error('the address could not be checked');
      return data;
    };
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const { free, reason } = await ask(address);
          if (signal.aborted) return;
          setAnswer({ address, state: free ? 'free' : (reason ?? 'taken') });
          if (free || reason !== 'taken') return;
          const names: string[] = [];
          for (const ending of ENDINGS) {
            const name = `${address.slice(0, PUBLIC_RULES.addressMax - ending.length - 1).replace(/-$/, '')}-${ending}`;
            if (address.endsWith(`-${ending}`) || addressProblem(name) !== null) continue;
            if ((await ask(name)).free) names.push(name);
            if (names.length === 2) break;
          }
          setNear({ of: address, names });
        } catch {
          if (signal.aborted) return;
          // A name already answered stays as it was answered.
          setAnswer((now) => (now?.address === address ? now : { address, state: 'unknown' }));
        }
      })();
    }, PAUSE_MS);
    return () => {
      run.abort();
      clearTimeout(timer);
    };
  }, [shell, address, local]);

  return {
    typed,
    address,
    state,
    near: state === 'taken' && near?.of === address ? near.names : [],
    type: setTyped,
    /** Publishing said so meanwhile. */
    taken: () => {
      setAnswer({ address, state: 'taken' });
    },
  };
}
export type Address = ReturnType<typeof useAddress>;
