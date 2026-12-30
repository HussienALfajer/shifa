// One command at a time to the patient app's clinic routes (slice A-11b-06): the same `commandId` until
// the server answered it, so a press after a lost answer is the first press again.
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useSignedIn } from '../account/data.ts';
import { type ClinicalResult, clinicalResult } from '../clinical/data.ts';
import { askAtBoard, bindKept } from '../offline/device.ts';
import { useShell } from '../providers.tsx';
import { useCommandId } from '../public-page/data.ts';

interface Answer<T> {
  data?: T | undefined;
  error?: unknown;
  response: Response;
}

export function useWrite() {
  const command = useCommandId();
  const { shell } = useShell();
  const session = useSignedIn();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  /** `name`: which button waits; `what`: all that is asked, so another ask is another command. */
  async function send<T>(
    name: string,
    what: unknown,
    ask: (commandId: string) => Promise<Answer<T>>,
  ): Promise<ClinicalResult<T>> {
    setBusy(name);
    const once = async () => {
      const id = command.of([name, what]);
      const answer = await clinicalResult(() => ask(id));
      if (answer.kind !== 'noAnswer') command.settled();
      return answer;
    };
    let result = await once();
    // Money from a session that has not opened «الدور اليوم» yet (OD-180): the device kept on this
    // browser is bound to it, then the press is sent once more. With none, the board asks for it.
    if (result.kind === 'refused' && result.code === 'device_required' && session?.tenantId) {
      const owner = { tenantId: session.tenantId, userId: session.userId };
      if ((await bindKept(shell.api, owner)).kind === 'bound') result = await once();
      else askAtBoard(queryClient, owner, session.sessionId);
    }
    setBusy(null);
    return result;
  }
  return { busy, send };
}
