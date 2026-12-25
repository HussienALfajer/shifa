// The papers chosen on this page (slice A-11a-03): each on its way by itself, with what its row says.
// Sent at once when chosen, as the drawing has it; the request itself is sent by its button.
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useSignedIn } from '../account/data.ts';
import { useShell } from '../providers.tsx';
import { type PaperKind, verificationKey } from './data.ts';
import { type PaperRefusal, preparePaper, sendPaper } from './send-paper.ts';

export type PaperStep =
  | { kind: 'preparing' }
  | { kind: 'sending'; percent: number; bytes: number }
  | { kind: 'refused'; refusal: PaperRefusal }
  /** On the server; what it was, for as long as the page is open. */
  | { kind: 'sent'; pdf: boolean; bytes: number };

export type PaperSteps = Partial<Record<PaperKind, PaperStep>>;

export function usePapers() {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const userId = useSignedIn()?.userId ?? '';
  const [steps, setSteps] = useState<PaperSteps>({});
  const runs = useRef(new Map<PaperKind, AbortController>());
  useEffect(() => {
    const under = runs.current;
    return () => {
      for (const run of under.values()) run.abort();
    };
  }, []);

  const pick = async (kind: PaperKind, file: File) => {
    runs.current.get(kind)?.abort();
    const run = new AbortController();
    runs.current.set(kind, run);
    const say = (step: PaperStep) => {
      if (!run.signal.aborted) setSteps((now) => ({ ...now, [kind]: step }));
    };
    say({ kind: 'preparing' });
    const paper = await preparePaper(file);
    if (run.signal.aborted) return;
    if ('why' in paper) {
      say({ kind: 'refused', refusal: paper });
      return;
    }
    const bytes = paper.blob.size;
    say({ kind: 'sending', percent: 0, bytes });
    const result = await sendPaper(
      shell.api,
      kind,
      paper,
      (offset) => {
        say({ kind: 'sending', percent: Math.floor((offset / bytes) * 100), bytes });
      },
      run.signal,
    );
    // Given up: another was chosen, or the page was left.
    if (result === null) return;
    if ('why' in result) say({ kind: 'refused', refusal: result });
    // Two papers may arrive in either order: the state is read, never taken from one answer.
    await queryClient.invalidateQueries({ queryKey: verificationKey(userId), exact: true });
    if (!('why' in result)) say({ kind: 'sent', pdf: paper.mime === 'application/pdf', bytes });
  };
  return {
    steps,
    pick,
    busy: Object.values(steps).some((s) => s.kind === 'preparing' || s.kind === 'sending'),
  };
}
