// The open report in React (slice A-08-07): one ReportSaver per opening; what is typed goes when the
// page is hidden, when the connection is back and before the page is left. And its issue (spec A-08
// criteria 12, 19, 21, 47): what is typed is saved first, for what is issued is what the server
// holds; after a lost answer the very same request goes again, so nothing is issued twice.
import type { Schemas } from '@shifa/api-client-ts';
import type { DocumentsKey, ReportsKey } from '@shifa/i18n';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { type ShowInApp, useShowInApp } from '../../patient-app/release/issue-part.tsx';
import { useShell } from '../../providers.tsx';
import { useAlerts } from '../chart/data.ts';
import { type ClinicalResult, clinicalResult } from '../data.ts';
import type { Printable } from '../documents/paper.tsx';
import { type Printing, printedOnce, usePrintDocument } from '../documents/use-print.ts';
import { reportSender } from './data.ts';
import {
  allergyKey,
  type Prefill,
  pageOf,
  type ReportPageData,
  type Signing,
  seenOf,
} from './model.ts';
import { ReportSaver, type ReportView } from './report-saver.ts';

type Head = Schemas['IssuedDocument'];

export function useReportSaver(draft: ReportPageData['report']) {
  const { shell } = useShell();
  const online = useOnline();
  const [saver] = useState(
    () => new ReportSaver({ draft, send: reportSender(shell.api, draft.id) }),
  );
  const view = useSyncExternalStore(saver.subscribe, saver.view);
  useEffect(() => saver.open(), [saver]);
  useEffect(() => {
    if (online) saver.wake();
  }, [saver, online]);
  useEffect(() => {
    const hide = () => {
      if (document.visibilityState === 'hidden' && saver.unsaved) void saver.flush();
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
    };
  }, [saver]);
  return { saver, view };
}

/** The chart's alerts, read again once an answer shows other allergies than the page opened with. */
export function useAlertsNow(tenantId: string, read: ReportPageData, view: ReportView) {
  const { data, refetch } = useAlerts(tenantId, read.patient.id, false);
  const now = allergyKey(view.draft.prefill);
  const seen = useRef(now);
  useEffect(() => {
    if (seen.current === now) return;
    seen.current = now;
    void refetch();
  }, [now, refetch]);
  return data?.alerts ?? read.alerts;
}

/** The recorded allergies the letter leaves out, as far as this screen knows. */
export const omittedOf = ({ draft, answers }: ReportView): string[] =>
  draft.kind !== 'referral'
    ? []
    : draft.warnings
        .filter((w) => w.key === 'allergy_omitted')
        .flatMap((w) => w.agents)
        .filter((agent) => !(answers['allergies'] ?? '').includes(agent));

export type Problem =
  | { from: 'reports'; key: ReportsKey }
  | { from: 'documents'; key: DocumentsKey };

export interface Issuing {
  /** `lost`: no answer came, and only trying again tells. */
  phase: 'write' | 'lost' | 'issued';
  document: Head | null;
  busy: 'print' | 'only' | null;
  problem: Problem | null;
  signing: Signing;
  setSigning: (signing: Signing) => void;
  /** «تظهر في تطبيق المريض» (A-11b-06). */
  app: ShowInApp;
  /** The chart's allergies are others than those the doctor last read here: they read them first. */
  allergiesChanged: boolean;
  readAllergies: () => void;
  /** The paper of the issued one. */
  paper: Printable | null;
  issue: (andPrint: boolean) => Promise<void>;
  print: () => Promise<void>;
  printing: Printing;
}

function problemOf({ status, code, reasons }: { status: number; code: string; reasons: string[] }) {
  const said = (key: ReportsKey): Problem => ({ from: 'reports', key });
  if (status === 429) return { from: 'documents', key: 'refusedBusy' } as const;
  if (reasons.includes('no_signature_image'))
    return { from: 'documents', key: 'refusedNoImage' } as const;
  if (reasons.includes('missing_required')) return said('refusedMissing');
  if (code === 'stale') return said('refusedStale');
  return said(code === 'patient_archived' ? 'refusedArchived' : 'refusedOther');
}

export function useIssueReport(
  read: ReportPageData,
  saver: ReportSaver,
  view: ReportView,
): Issuing {
  const { shell } = useShell();
  const printing = usePrintDocument();
  const { signing: offer } = read;
  const [signing, setSigning] = useState<Signing>(
    offer.default === 'image' && offer.imageAvailable ? 'image' : 'hand',
  );
  const [phase, setPhase] = useState<Issuing['phase']>('write');
  const [document, setDocument] = useState<Head | null>(null);
  const [busy, setBusy] = useState<Issuing['busy']>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [known, setKnown] = useState<Prefill>(read.report.prefill);
  const [printed, setPrinted] = useState<Printable | null>(null);
  const app = useShowInApp(read);
  const command = useRef({ id: '', said: '' });
  const letter = view.draft.kind === 'referral';
  const changedOn = (draft: ReportView['draft']) =>
    letter && allergyKey(draft.prefill) !== allergyKey(known);

  const print = (head: Head) =>
    printing.print(head.id, ({ page, images, printedAt }) => {
      setPrinted({ page, images });
      setDocument(printedOnce(head, printedAt));
    });

  const refuse = (result: Exclude<ClinicalResult<Head>, { kind: 'ok' }>) => {
    if (result.kind === 'noAnswer') {
      setPhase('lost');
      return;
    }
    // Nothing was issued: a changed choice, or the same one again, is a new command.
    command.current = { id: '', said: '' };
    setPhase('write');
    if (result.code === 'document_issued') {
      // Issued elsewhere, and not as it is here: its own document says what it says.
      saver.close({ why: 'issued', documentId: result.error.documentId ?? null });
      return;
    }
    const draft = result.code === 'stale' ? result.error.reportDraft : undefined;
    if (draft) {
      saver.adopt(draft);
      // Its own notice says what changed in the chart, or asks which version to keep.
      if (changedOn(draft) || saver.view().state.kind === 'stale') return;
    }
    setProblem(problemOf(result));
  };

  const issue = async (andPrint: boolean) => {
    setProblem(null);
    setBusy(andPrint ? 'print' : 'only');
    try {
      const before = omittedOf(view).join('\n');
      if (!(await saver.flush())) return;
      const now = saver.view();
      // The save may have found an allergy: what it says is read before a letter goes out.
      if (changedOn(now.draft) || omittedOf(now).join('\n') !== before) return;
      const said = {
        expectVersion: saver.version,
        signing,
        ...(letter ? { seen: seenOf(known) } : {}),
        ...app.said,
      };
      const key = JSON.stringify(said);
      if (command.current.said !== key) command.current = { id: crypto.randomUUID(), said: key };
      const result = await clinicalResult(() =>
        shell.api.POST('/clinical/reports/{id}/issue', {
          params: { path: { id: view.draft.id } },
          body: { commandId: command.current.id, ...said },
        }),
      );
      if (result.kind !== 'ok') {
        refuse(result);
        return;
      }
      setPhase('issued');
      setDocument(result.value);
      if (andPrint) await print(result.value);
    } finally {
      setBusy(null);
    }
  };

  // Until it is printed, the page as it was typed with its number: the content that was frozen.
  const { answers } = view;
  const paper = useMemo(() => {
    if (printed !== null || document === null) return printed;
    return { page: pageOf(read, answers, signing, document.number), images: read.images };
  }, [printed, document, read, answers, signing]);

  return {
    phase,
    document,
    busy,
    problem,
    signing,
    setSigning,
    app,
    allergiesChanged: changedOn(view.draft),
    readAllergies: () => {
      setKnown(view.draft.prefill);
    },
    paper,
    issue,
    print: async () => {
      if (document !== null) await print(document);
    },
    printing,
  };
}
