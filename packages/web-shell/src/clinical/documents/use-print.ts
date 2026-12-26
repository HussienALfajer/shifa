// Printing an issued document (slice A-08-06; spec A-08 criteria 21, 25, 27; the screen contract's
// «الطباعة» row): the server says what is printed, the original or a marked copy, and writes the
// print down; the browser prints that page and no other. One command until an answer came, so a
// press repeated after a lost answer is not a second print.
import type { DocumentsKey } from '@shifa/i18n';
import { useRef, useState } from 'react';
import { printDocument } from '../../print/document-page.ts';
import { useShell } from '../../providers.tsx';
import { clinicalResult } from '../data.ts';
import { useSameMember } from '../same-member.ts';
import type { Printable } from './paper.tsx';
import type { DocumentHead } from './text.ts';

export interface Printed extends Printable {
  printedAt: string;
}

export interface Printing {
  busy: boolean;
  /** Why the last press printed nothing. */
  problem: DocumentsKey | null;
  /** `onGiven`: the server wrote the print down and gave the page, just before it is printed. */
  print: (documentId: string, onGiven: (printed: Printed) => void) => Promise<void>;
}

/** The document after one more print, without reading it again (each read is audited). */
export const printedOnce = <T extends DocumentHead>(document: T, at: string): T => ({
  ...document,
  printed: {
    firstAt: document.printed?.firstAt ?? at,
    count: (document.printed?.count ?? 0) + 1,
  },
});

function refusedWord(status: number): DocumentsKey {
  if (status === 429) return 'printBusyText';
  return status === 403 || status === 404 ? 'printDeniedText' : 'printFailedText';
}

export function usePrintDocument(): Printing {
  const { shell } = useShell();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<DocumentsKey | null>(null);
  const sameMember = useSameMember();
  const command = useRef<{ id: string; documentId: string } | null>(null);
  const print: Printing['print'] = async (documentId, onGiven) => {
    if (command.current?.documentId !== documentId)
      command.current = { id: crypto.randomUUID(), documentId };
    const commandId = command.current.id;
    const here = sameMember();
    setBusy(true);
    setProblem(null);
    try {
      const result = await clinicalResult(() =>
        shell.api.POST('/clinical/documents/{id}/prints', {
          params: { path: { id: documentId } },
          body: { commandId },
        }),
      );
      if (!here()) return;
      if (result.kind !== 'ok') {
        if (result.kind === 'refused') command.current = null;
        setProblem(result.kind === 'refused' ? refusedWord(result.status) : 'printFailedText');
        return;
      }
      command.current = null;
      onGiven(result.value);
      try {
        await printDocument(result.value.page, result.value.images, here);
      } catch {
        setProblem('printUnopenedText');
      }
    } finally {
      setBusy(false);
    }
  };
  return { busy, problem, print };
}
