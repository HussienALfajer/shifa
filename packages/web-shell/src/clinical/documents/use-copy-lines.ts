// «انسخ أدويتها إلى وصفة جديدة» (slice A-08-06; `A08Documents`; spec A-08 criterion 38; improvement 13):
// a new draft in an open visit of one's own, which takes the lines when it opens. The chart does
// not say which of its open visits is the member's, so the server is asked: it refuses the others.
import type { DocumentsKey } from '@shifa/i18n';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { dayIn, fullDate } from '../../appointments/time.ts';
import { useShell } from '../../providers.tsx';
import { clinicalResult } from '../data.ts';
import { holdCopied } from '../prescription/copied-lines.ts';
import type { DocumentView } from './data.ts';
import { documentTitle, useDocumentText } from './text.ts';

export function useCopyLines(tenantId: string, openVisits: readonly string[]) {
  const text = useDocumentText();
  const client = useQueryClient();
  const { shell } = useShell();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<DocumentsKey | null>(null);
  // Pressed again after a lost answer, a visit gets the same draft, never a second.
  const commands = useRef(new Map<string, string>());
  const commandOf = (visitId: string) => {
    const known = commands.current.get(visitId) ?? crypto.randomUUID();
    commands.current.set(visitId, known);
    return known;
  };
  /** The draft it began, or why there is none. */
  const begin = async (): Promise<{ visitId: string; id: string } | DocumentsKey> => {
    for (const visitId of openVisits) {
      const result = await clinicalResult(() =>
        shell.api.POST('/clinical/visits/{id}/prescriptions', {
          params: { path: { id: visitId } },
          body: { commandId: commandOf(visitId) },
        }),
      );
      if (result.kind === 'ok') return { visitId, id: result.value.id };
      if (result.kind === 'noAnswer' || result.status === 429) return 'copyFailed';
    }
    return 'copyNeedsVisit';
  };
  const copy = async ({ document, page }: DocumentView) => {
    setProblem(null);
    setBusy(true);
    const begun = await begin();
    if (typeof begun === 'string') setProblem(begun);
    else {
      holdCopied(client, tenantId, begun.id, {
        lines: page.content.lines,
        date: fullDate(dayIn(document.issuedAt, page.timeZone)),
        from: documentTitle(text, document),
      });
      await navigate({
        to: '/visits/$id/prescriptions/$prescriptionId',
        params: { id: begun.visitId, prescriptionId: begun.id },
      });
    }
    setBusy(false);
  };
  return { busy, problem, copy };
}
