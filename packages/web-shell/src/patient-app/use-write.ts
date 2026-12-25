// One command at a time to the patient app's clinic routes (slice A-11b-06): the same `commandId` until
// the server answered it, so a press after a lost answer is the first press again.
import { useState } from 'react';
import { type ClinicalResult, clinicalResult } from '../clinical/data.ts';
import { useCommandId } from '../public-page/data.ts';

interface Answer<T> {
  data?: T | undefined;
  error?: unknown;
  response: Response;
}

export function useWrite() {
  const command = useCommandId();
  const [busy, setBusy] = useState<string | null>(null);
  /** `name`: which button waits; `what`: all that is asked, so another ask is another command. */
  async function send<T>(
    name: string,
    what: unknown,
    ask: (commandId: string) => Promise<Answer<T>>,
  ): Promise<ClinicalResult<T>> {
    setBusy(name);
    const id = command.of([name, what]);
    const result = await clinicalResult(() => ask(id));
    if (result.kind !== 'noAnswer') command.settled();
    setBusy(null);
    return result;
  }
  return { busy, send };
}
