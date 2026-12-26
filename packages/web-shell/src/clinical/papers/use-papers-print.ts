// Printing from «أوراق اليوم» (slice A-08-08; spec A-08 criteria 25, 43, 55): one paper, or all that wait
// for a patient in one press of the printer's window. The server writes each print down and says what
// is printed; the screen never claims that paper came out, it asks. One command a paper until an
// answer came, so a press repeated after a lost answer is not a second print.

import type { DocumentsKey } from '@shifa/i18n';
import type { PrintedPage } from '@shifa/print-templates';
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { papersHtml, printHtml } from '../../print/document-page.ts';
import { useShell } from '../../providers.tsx';
import { clinicalResult } from '../data.ts';
import { useSameMember } from '../same-member.ts';
import { papersKey } from './data.ts';
import { type SentPapers, stateOf, type TodayDocument } from './papers-model.ts';

const wordOf = (status: number): DocumentsKey => {
  if (status === 429) return 'printBusyText';
  return status === 403 || status === 404 ? 'printDeniedText' : 'printFailedText';
};

export interface PapersPrint {
  busy: boolean;
  /** Why the last press printed nothing, or not all. */
  problem: DocumentsKey | null;
  sent: SentPapers;
  /** Said to be out, from this page. */
  mine: ReadonlySet<string>;
  print: (papers: readonly TodayDocument[]) => Promise<void>;
  out: (ids: readonly string[]) => void;
  /** «استُردّت». */
  back: (id: string) => Promise<void>;
  backFailed: boolean;
}

export function usePapersPrint(tenantId: string, branchId: string | null): PapersPrint {
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const sameMember = useSameMember();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<DocumentsKey | null>(null);
  const [backFailed, setBackFailed] = useState(false);
  const [sent, setSent] = useState<SentPapers>({});
  const [mine, setMine] = useState<ReadonlySet<string>>(new Set());
  const commands = useRef(new Map<string, string>());
  const commandOf = (what: string) => {
    const held = commands.current.get(what) ?? crypto.randomUUID();
    commands.current.set(what, held);
    return held;
  };
  const reread = () => queryClient.invalidateQueries({ queryKey: papersKey(tenantId, branchId) });

  const give = async (id: string) => {
    const result = await clinicalResult(() =>
      shell.api.POST('/clinical/documents/{id}/prints', {
        params: { path: { id } },
        body: { commandId: commandOf(`print:${id}`) },
      }),
    );
    if (result.kind !== 'noAnswer') commands.current.delete(`print:${id}`);
    return result;
  };

  const print: PapersPrint['print'] = async (papers) => {
    const here = sameMember();
    setBusy(true);
    setProblem(null);
    const given: PrintedPage[] = [];
    const now: Record<string, SentPapers[string]> = {};
    try {
      // One after another: what one refusal stops, the next would meet too.
      for (const paper of papers) {
        const result = await give(paper.id);
        if (!here()) return;
        if (result.kind !== 'ok') {
          setProblem(result.kind === 'refused' ? wordOf(result.status) : 'printFailedText');
          break;
        }
        const { page, images, printedAt } = result.value;
        given.push({ page, images });
        now[paper.id] = { at: printedAt, was: sent[paper.id]?.was ?? stateOf(paper) };
      }
      const [first, ...rest] = given;
      if (first === undefined) return;
      // The server has them printed: until somebody answers they are asked about, also when the
      // printer's window did not open.
      setSent((held) => ({ ...held, ...now }));
      try {
        await printHtml(papersHtml([first, ...rest]), here);
      } catch {
        setProblem('printUnopenedText');
      }
    } finally {
      setBusy(false);
      void reread();
    }
  };

  const back: PapersPrint['back'] = async (id) => {
    setBusy(true);
    setBackFailed(false);
    const what = `back:${id}`;
    const result = await clinicalResult(() =>
      shell.api.POST('/clinical/documents/{id}/recovered', {
        params: { path: { id } },
        body: { commandId: commandOf(what) },
      }),
    );
    if (result.kind !== 'noAnswer') commands.current.delete(what);
    setBackFailed(result.kind !== 'ok');
    await reread();
    setBusy(false);
  };

  return {
    busy,
    problem,
    sent,
    mine,
    print,
    out: (ids) => {
      setSent((held) =>
        Object.fromEntries(Object.entries(held).filter(([id]) => !ids.includes(id))),
      );
      setMine((held) => new Set([...held, ...ids]));
    },
    back,
    backFailed,
  };
}
