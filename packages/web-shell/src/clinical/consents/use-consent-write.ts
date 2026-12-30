// One write on a consent at a time, and why it was not kept, in the member's words (slice B-02-10; the
// B-02 screen contract's refusals). After a lost answer the same press sends the same command.

import { useState } from 'react';
import type { ShellClient } from '../../client.ts';
import { useWrite } from '../../patient-app/use-write.ts';
import { useShell } from '../../providers.tsx';
import type { ClinicalResult } from '../data.ts';
import { ADULT } from '../plans/plans-tab.tsx';
import type { Said } from '../plans/said.tsx';
import type { ConsentsText } from './text.ts';

type NotDone = Exclude<ClinicalResult<unknown>, { kind: 'ok' }>;

/** `status`: of an answer that said nothing of the command (503: the files are not there). */
export function notDoneSaid(text: ConsentsText, result: NotDone, status = 0): Said {
  if (result.kind === 'noAnswer')
    return status === 503
      ? { tone: 'danger', words: text('refusedFiles') }
      : { tone: 'danger', title: text('lostTitle'), words: text('lostText'), isLost: true };
  const { code, reasons } = result;
  const said = (words: string): Said => ({ tone: 'danger', words });
  if (result.status === 429) return said(text('refusedBusy'));
  switch (code) {
    case 'stale':
      return said(text('refusedStale'));
    case 'record_changed':
      return said(text('refusedChanged'));
    case 'patient_archived':
    case 'patient_merged':
      return said(text('refusedArchived'));
    case 'forbidden':
      return said(text('refusedForbidden'));
    case 'feature_unavailable':
      return said(text('refusedPack'));
    case 'no_text':
      return said(text('refusedText'));
  }
  if (reasons.includes('one_kind')) return said(text('refusedKind'));
  if (reasons.includes('future_date')) return said(text('futureDate'));
  if (reasons.includes('range')) return said(text('withdrawRange'));
  if (reasons.includes('empty_signature')) return said(text('signShort'));
  if (reasons.includes('guardian_needed')) return said(text('guardianNeeded', { age: ADULT }));
  if (reasons.includes('photo_missing')) return said(text('photoMissing'));
  if (reasons.includes('photo_used')) return said(text('photoUsed'));
  return said(text('refusedOther'));
}

interface Answer<T> {
  data?: T | undefined;
  error?: unknown;
  response: Response;
}

/** `onStale`: another device was faster; what is shown is read again, and says it. */
export function useConsentWrite(text: ConsentsText, onStale: (said: Said) => void) {
  const { shell } = useShell();
  const { busy, send } = useWrite();
  const [said, setSaid] = useState<Said | null>(null);
  async function write<T>(
    name: string,
    what: unknown,
    ask: (api: ShellClient['api'], commandId: string) => Promise<Answer<T>>,
    onRefused?: (reasons: readonly string[]) => void,
  ): Promise<{ readonly value: T } | null> {
    setSaid(null);
    let status = 0;
    const result = await send(name, what, async (commandId) => {
      status = 0;
      const answer = await ask(shell.api, commandId);
      ({ status } = answer.response);
      return answer;
    });
    if (result.kind === 'ok') return { value: result.value };
    const why = notDoneSaid(text, result, status);
    const isStale =
      result.kind === 'refused' && ['stale', 'record_changed', 'no_text'].includes(result.code);
    if (result.kind === 'refused') onRefused?.(result.reasons);
    if (isStale) onStale(why);
    else setSaid(why);
    return null;
  }
  return { busy, said, setSaid, write };
}
