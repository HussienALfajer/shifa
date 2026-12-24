// The bar under the prescription (slice A-08-06; `A08Prescription`): «معاينة وإصدار», or the first thing
// that stands in its way in words, and the way back or out of the draft. What is typed is saved
// before the dialog opens, for what is issued is what the server holds.
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Button,
  Icon,
} from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { buttonLinkClass } from '../../admin/button-link.tsx';
import { useShell } from '../../providers.tsx';
import { clinicalResult, type Visit } from '../data.ts';
import { useDocumentText } from '../documents/text.ts';
import { checkOf, knownAgents, safetyOf } from './checks.ts';
import type { PrescriptionPage } from './data.ts';
import type { DraftSaver, DraftView } from './draft-saver.ts';
import { missingOf } from './model.ts';
import { type RxText, useRxText } from './text.ts';
import type { Asked } from './use-issue.ts';

/** What stands in the way of issuing, the first of it; null when nothing does. */
export function whyNot(
  text: RxText,
  { view, page, online }: { view: DraftView; page: PrescriptionPage; online: boolean },
): string | null {
  const known = knownAgents(view, page.alerts).length;
  const decide = view.lines.filter((l) => checkOf(safetyOf(l, view), known) === 'decide').length;
  if (view.theirs !== null) return text('saveStale');
  if (view.state.kind === 'refused') return text('saveRefused');
  if (!online) return text('whyOffline');
  if (view.lines.length === 0) return text('whyEmpty');
  if (decide > 0) return text('whyDecision', { count: decide });
  if (view.lines.some((l) => missingOf(l).length > 0)) return text('whyMissing');
  return null;
}

function DiscardDraft({
  prescriptionId,
  saver,
  online,
  onDiscarded,
}: {
  prescriptionId: string;
  saver: DraftSaver;
  online: boolean;
  onDiscarded: () => void;
}) {
  const text = useDocumentText();
  const rx = useRxText();
  const { shell } = useShell();
  const [asking, setAsking] = useState(false);
  const [changed, setChanged] = useState(false);
  const discard = async () => {
    setChanged(false);
    // The last save on its way would make another version than the one asked about.
    await saver.flush();
    const result = await clinicalResult(() =>
      shell.api.DELETE('/clinical/prescriptions/{id}', {
        params: { path: { id: prescriptionId }, query: { expectVersion: saver.version } },
      }),
    );
    if (result.kind === 'ok' || (result.kind === 'refused' && result.status === 404)) {
      onDiscarded();
      return;
    }
    if (result.kind === 'refused' && result.error.prescription) {
      saver.adopt(result.error.prescription);
      setChanged(true);
    }
    throw new Error('not discarded');
  };
  return (
    <>
      <Button
        variant="ghost"
        startIcon="trash"
        disabled={!online}
        onClick={() => {
          setChanged(false);
          setAsking(true);
        }}
      >
        {text('discard')}
      </Button>
      {asking && (
        <AlertDialog open onOpenChange={setAsking}>
          <AlertDialogContent
            tone="danger"
            title={text('discardTitle')}
            description={text('discardText')}
          >
            <AlertDialogCancel>{rx('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              errorText={text(changed ? 'discardChanged' : 'discardFailed')}
              onAction={discard}
            >
              {text('discard')}
            </AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  );
}

export function IssueBar({
  visit,
  page,
  view,
  saver,
  writing,
  online,
  onAsk,
  onDiscarded,
}: {
  visit: Visit;
  page: PrescriptionPage;
  view: DraftView;
  saver: DraftSaver;
  writing: boolean;
  online: boolean;
  onAsk: (asked: Asked) => void;
  onDiscarded: () => void;
}) {
  const text = useRxText();
  const [opening, setOpening] = useState(false);
  const [unsaved, setUnsaved] = useState(false);
  const { prescription } = page;
  const reading = visit.own || visit.supportSession;
  const issues = writing && prescription.allowed.includes('issue_prescription');
  const why = whyNot(text, { view, page, online });
  const ask = async () => {
    setOpening(true);
    const saved = await saver.flush();
    setOpening(false);
    setUnsaved(!saved);
    // The save may have found an allergy: the line says it, and the bar too.
    const now = saver.view();
    if (!saved || whyNot(text, { view: now, page, online }) !== null) return;
    onAsk({ id: prescription.id, visitId: visit.id, version: saver.version, view: now });
  };
  const words = () => {
    if (!writing)
      return reading ? text('whyReading') : text('whyOther', { name: visit.doctor.name });
    if (why !== null) return why;
    return text(unsaved && view.state.kind !== 'saved' ? 'whyUnsaved' : 'whyReady');
  };
  return (
    <section
      aria-label={text('rx')}
      data-testid="rx-bar"
      className="sticky bottom-0 z-1 -mx-4 flex flex-wrap items-center gap-3 border-t border-border-default bg-bg-surface px-4 py-3 md:mx-0 md:rounded-surface md:border"
    >
      {issues && (
        <Button
          variant="primary"
          size="lg"
          startIcon="printer"
          loading={opening}
          disabled={why !== null}
          onClick={ask}
        >
          {text('issue')}
        </Button>
      )}
      <span
        role="status"
        className="min-w-0 flex-1 basis-(--shifa-width-60) text-caption leading-body text-text-muted"
      >
        {words()}
      </span>
      {writing && prescription.allowed.includes('discard_prescription') && (
        <DiscardDraft
          prescriptionId={prescription.id}
          saver={saver}
          online={online}
          onDiscarded={onDiscarded}
        />
      )}
      <Link to="/visits/$id" params={{ id: visit.id }} className={buttonLinkClass('ghost')}>
        <Icon name="arrow-back" />
        {text('backToVisit')}
      </Link>
    </section>
  );
}
