// Issuing a draft (slice A-08-06; `A08IssueDialog`; spec A-08 criteria 9, 12, 14, 21, 24, 30; the screen
// contract's «إصدار الوصفة» row): the page as it would be printed, asked for again at each choice, and
// the issue itself. What is issued is the version the dialog was opened over. After a lost answer
// the very same request goes again, so a prescription is never issued twice; a refusal issued
// nothing and took no number.
import type { Schemas } from '@shifa/api-client-ts';
import type { DocumentsKey } from '@shifa/i18n';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useMemo, useRef, useState } from 'react';
import { type ShowInApp, useShowInApp } from '../../patient-app/release/issue-part.tsx';
import { useShell } from '../../providers.tsx';
import { type ClinicalResult, clinicalResult } from '../data.ts';
import type { Printable } from '../documents/paper.tsx';
import { type Printing, printedOnce, usePrintDocument } from '../documents/use-print.ts';
import { rxKey } from './data.ts';
import type { DraftView } from './draft-saver.ts';
import type { Prescription } from './model.ts';

export type Preview = Schemas['PrescriptionPreview'];
export type Signing = Preview['signing']['default'];
export type UnacknowledgedLine = Schemas['UnacknowledgedLine'];
type Head = Schemas['IssuedDocument'];

/** What the dialog is about: the draft as it was saved when it was opened. */
export interface Asked {
  id: string;
  version: number;
  view: DraftView;
}

export type IssuePhase =
  | { kind: 'choose' }
  /** No answer came: only the same request may go. */
  | { kind: 'lost' }
  | { kind: 'allergy'; lines: readonly UnacknowledgedLine[] }
  | { kind: 'stale' }
  | { kind: 'issued'; document: Head };

export interface Issuing {
  phase: IssuePhase;
  busy: 'print' | 'only' | null;
  /** Why the last press issued nothing, but for what has a phase of its own. */
  problem: DocumentsKey | null;
  preview: {
    data: Preview | undefined;
    /** The paper of the choices made is on its way: nothing is issued before it is seen. */
    waiting: boolean;
    failed: boolean;
    again: () => void;
  };
  paper: Printable | undefined;
  signing: Signing;
  setSigning: (signing: Signing) => void;
  diagnosis: boolean;
  setDiagnosis: (on: boolean) => void;
  medications: ReadonlySet<string>;
  toggleMedication: (lineId: string, on: boolean) => void;
  /** «تظهر في تطبيق المريض» (A-11b-06). */
  app: ShowInApp;
  issue: (andPrint: boolean) => Promise<void>;
  /** Prints the issued one, again too. */
  print: () => Promise<void>;
  printing: Printing;
}

function problemOf(code: string, status: number, reasons: readonly string[]): DocumentsKey {
  if (status === 429) return 'refusedBusy';
  if (code === 'patient_archived') return 'refusedArchived';
  if (code === 'visit_signed') return 'refusedSigned';
  if (reasons.includes('history_full')) return 'refusedHistoryFull';
  if (reasons.includes('no_signature_image')) return 'refusedNoImage';
  if (reasons.includes('incomplete_line') || reasons.includes('empty_prescription'))
    return 'refusedIncomplete';
  return 'refusedOther';
}

function usePreview(
  tenantId: string,
  id: string,
  version: number,
  body: Schemas['PreviewPrescriptionRequest'],
) {
  const { shell } = useShell();
  return useQuery({
    queryKey: rxKey(tenantId, id, 'preview', String(version), body.signing, String(body.diagnosis)),
    queryFn: async (): Promise<Preview> => {
      const { data } = await shell.api.POST('/clinical/prescriptions/{id}/preview', {
        params: { path: { id } },
        body,
      });
      if (!data) throw new Error('POST /clinical/prescriptions/:id/preview failed');
      return data;
    },
    // The paper stays while another choice of it is made ready.
    placeholderData: keepPreviousData,
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export function useIssue(
  tenantId: string,
  asked: Asked,
  onStale: (prescription: Prescription) => void,
  onElsewhere: () => void,
): Issuing {
  const { shell } = useShell();
  const printing = usePrintDocument();
  const [phase, setPhase] = useState<IssuePhase>({ kind: 'choose' });
  const [busy, setBusy] = useState<Issuing['busy']>(null);
  const [problem, setProblem] = useState<DocumentsKey | null>(null);
  const [picked, setPicked] = useState<Signing | null>(null);
  const [offer, setOffer] = useState<Preview['signing'] | null>(null);
  const [diagnosis, setDiagnosis] = useState(false);
  const [medications, setMedications] = useState<ReadonlySet<string>>(new Set());
  const [printed, setPrinted] = useState<Printable | null>(null);
  const command = useRef({ id: '', said: '' });
  const usual = offer?.default === 'image' && offer.imageAvailable ? 'image' : 'hand';
  const signing = picked ?? usual;
  const read = usePreview(tenantId, asked.id, asked.version, { signing, diagnosis });
  if (offer === null && read.data !== undefined) setOffer(read.data.signing);
  const app = useShowInApp(read.data);

  const print = (document: Head) =>
    printing.print(document.id, ({ page, images, printedAt }) => {
      setPrinted({ page, images });
      setPhase({ kind: 'issued', document: printedOnce(document, printedAt) });
    });

  const refuse = (result: Exclude<ClinicalResult<Head>, { kind: 'ok' }>) => {
    if (result.kind === 'noAnswer') {
      setPhase({ kind: 'lost' });
      return;
    }
    const { code, status, reasons, error } = result;
    // Nothing was issued: a changed choice, or the same one again, is a new command.
    command.current = { id: '', said: '' };
    if (code === 'allergy_unacknowledged') {
      setPhase({ kind: 'allergy', lines: error.lineAllergies ?? [] });
      return;
    }
    if (code === 'stale' && error.prescription) {
      onStale(error.prescription);
      setPhase({ kind: 'stale' });
      return;
    }
    // Issued elsewhere from another version: not this paper, so its page says so and opens it.
    if (code === 'document_issued') {
      onElsewhere();
      return;
    }
    setPhase({ kind: 'choose' });
    setProblem(problemOf(code, status, reasons));
  };

  const issue = async (andPrint: boolean) => {
    const said = {
      expectVersion: asked.version,
      signing,
      diagnosis,
      medicationLineIds: [...medications],
      ...app.said,
    };
    const key = JSON.stringify(said);
    if (command.current.said !== key) command.current = { id: crypto.randomUUID(), said: key };
    setBusy(andPrint ? 'print' : 'only');
    setProblem(null);
    const result = await clinicalResult(() =>
      shell.api.POST('/clinical/prescriptions/{id}/issue', {
        params: { path: { id: asked.id } },
        body: { commandId: command.current.id, ...said },
      }),
    );
    if (result.kind === 'ok') {
      setPhase({ kind: 'issued', document: result.value });
      if (andPrint) await print(result.value);
    } else refuse(result);
    setBusy(null);
  };

  const issued = phase.kind === 'issued' ? phase.document : null;
  const data = read.data;
  // Until it is printed, the previewed page with its number: the content that was frozen.
  const paper = useMemo(() => {
    if (printed !== null || data === undefined) return printed ?? undefined;
    if (issued === null) return data;
    return { page: { ...data.page, number: issued.number }, images: data.images };
  }, [printed, data, issued]);
  return {
    phase,
    busy,
    problem,
    preview: {
      data,
      waiting: read.isPending || read.isPlaceholderData,
      failed: read.isError && !read.isFetching,
      again: () => void read.refetch(),
    },
    paper,
    signing,
    setSigning: setPicked,
    diagnosis,
    setDiagnosis,
    medications,
    toggleMedication: (lineId, on) => {
      setMedications((held) => {
        const next = new Set(held);
        if (on) next.add(lineId);
        else next.delete(lineId);
        return next;
      });
    },
    app,
    issue,
    print: async () => {
      if (issued !== null) await print(issued);
    },
    printing,
  };
}
