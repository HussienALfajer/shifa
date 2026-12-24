// «الوصفات» of a visit and the question at signing (slice A-08-06; `A08Prescription` states `visit`,
// `signAsk`; spec A-08 criteria 5, 11): its drafts, what was issued, and a new one. A visit is not
// signed over a draft: the doctor opens it, or deletes it and goes on to sign.
import type { Schemas } from '@shifa/api-client-ts';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Badge,
  Button,
} from '@shifa/ui';
import { Link, useNavigate } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { buttonLinkClass } from '../../admin/button-link.tsx';
import { useShell } from '../../providers.tsx';
import { clinicalResult, type Visit } from '../data.ts';
import { drugsLine, listTitle, useDocumentText } from '../documents/text.ts';
import { DocumentViewer } from '../documents/viewer.tsx';
import { Nothing, Panel } from '../panel.tsx';
import { momentOn } from '../text.ts';
import type { Signing } from '../visit/use-signing.ts';
import { drugsCount, useRxText } from './text.ts';

type Draft = Schemas['PrescriptionDraft'];
type Document = Schemas['DocumentHead'];

const PAGE = '/visits/$id/prescriptions/$prescriptionId';
const ROW =
  'flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border-default py-3 first:border-t-0';

function DraftRow({
  visit,
  draft,
  allowed,
}: {
  visit: Visit;
  draft: Draft;
  /** By the draft, not the visit: a replacement is written in a signed one too. */
  allowed: Schemas['VisitPrescription']['allowed'];
}) {
  const text = useRxText();
  const mine = allowed.includes('edit_prescription');
  return (
    <li className={ROW}>
      <span className="flex min-w-0 flex-1 basis-(--shifa-width-37-5) flex-col gap-1">
        <strong className="text-data leading-body">{text('cardDraft')}</strong>
        <span className="text-caption leading-body text-text-muted">
          {drugsCount(text, draft.lineCount)} ·{' '}
          {text('cardSaved', { time: momentOn(draft.updatedAt, visit) })}
        </span>
      </span>
      <Badge tone="warning">{text('stateDraft')}</Badge>
      <Link
        to={PAGE}
        params={{ id: visit.id, prescriptionId: draft.id }}
        className={buttonLinkClass(mine ? 'primary' : 'secondary')}
      >
        {text(mine ? 'cardContinue' : 'cardRead')}
      </Link>
    </li>
  );
}

function DocumentRow({
  visit,
  document,
  drugs,
  online,
  onOpen,
}: {
  visit: Visit;
  document: Document;
  drugs: readonly string[];
  online: boolean;
  onOpen: (id: string) => void;
}) {
  const text = useRxText();
  const documentText = useDocumentText();
  const { cancelled } = document;
  return (
    <li className={ROW}>
      <span className="flex min-w-0 flex-1 basis-(--shifa-width-37-5) flex-col gap-1">
        <strong className="text-data leading-body">{listTitle(documentText, document)}</strong>
        {drugs.length > 0 && (
          <span className="text-data leading-body break-words">{drugsLine(drugs)}</span>
        )}
        <span className="text-caption leading-body text-text-muted">
          {text('cardIssued', { time: momentOn(document.issuedAt, visit) })}
          {cancelled !== null &&
            ` · ${text('cardCancelled', { time: momentOn(cancelled.at, visit) })}`}
        </span>
      </span>
      {cancelled === null ? (
        <Badge tone="success">{text('stateIssued')}</Badge>
      ) : (
        <Badge tone="danger">{text('stateCancelled')}</Badge>
      )}
      <Button
        variant="secondary"
        startIcon="eye"
        aria-label={documentText('openOf', { title: listTitle(documentText, document) })}
        disabled={!online}
        onClick={() => {
          onOpen(document.id);
        }}
      >
        {documentText('open')}
      </Button>
    </li>
  );
}

export function PrescriptionsCard({
  tenantId,
  visit,
  online,
  onChanged,
}: {
  tenantId: string;
  visit: Visit;
  online: boolean;
  /** One was cancelled: the visit is read again. */
  onChanged: () => void;
}) {
  const text = useRxText();
  const [opened, setOpened] = useState<string | null>(null);
  const navigate = useNavigate();
  const { shell } = useShell();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  // Pressed again after a lost answer it is the same one, never a second.
  const command = useRef(crypto.randomUUID());
  const add = async () => {
    setBusy(true);
    setFailed(false);
    const result = await clinicalResult(() =>
      shell.api.POST('/clinical/visits/{id}/prescriptions', {
        params: { path: { id: visit.id } },
        body: { commandId: command.current },
      }),
    );
    if (result.kind === 'ok')
      await navigate({ to: PAGE, params: { id: visit.id, prescriptionId: result.value.id } });
    else {
      setFailed(true);
      if (result.kind === 'refused') command.current = crypto.randomUUID();
    }
    setBusy(false);
  };
  const { prescriptions } = visit;
  const mayAdd = visit.allowed.includes('write_prescription');
  return (
    <Panel
      data-testid="visit-prescriptions"
      title={text('card')}
      action={
        mayAdd && (
          <Button startIcon="plus" loading={busy} disabled={!online} onClick={add}>
            {text('cardNew')}
          </Button>
        )
      }
    >
      {failed && (
        <p role="alert" className="m-0 text-data leading-body text-status-danger-fg">
          {text('cardFailed')}
        </p>
      )}
      {prescriptions.length === 0 ? (
        <Nothing>{text('cardNone')}</Nothing>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {prescriptions.map(({ draft, document, drugs, allowed }) =>
            draft !== null ? (
              <DraftRow key={draft.id} visit={visit} draft={draft} allowed={allowed} />
            ) : document !== null ? (
              <DocumentRow
                key={document.id}
                visit={visit}
                document={document}
                drugs={drugs}
                online={online}
                onOpen={setOpened}
              />
            ) : null,
          )}
        </ul>
      )}
      {opened !== null && (
        <DocumentViewer
          tenantId={tenantId}
          id={opened}
          openVisits={mayAdd ? [visit.id] : []}
          onChanged={onChanged}
          onClose={() => {
            setOpened(null);
          }}
        />
      )}
    </Panel>
  );
}

export function DraftsQuestion({
  visitId,
  drafts,
  signing,
}: {
  visitId: string;
  drafts: readonly Draft[];
  signing: Signing;
}) {
  const text = useRxText();
  const navigate = useNavigate();
  const [first] = drafts;
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) signing.cancel(drafts);
      }}
    >
      <AlertDialogContent
        title={text('signDraftTitle')}
        description={
          drafts.length === 1
            ? text('signDraftText', { count: first?.lineCount ?? 0 })
            : text('signDraftsText', { count: drafts.length })
        }
      >
        <AlertDialogCancel>{text('cancel')}</AlertDialogCancel>
        <AlertDialogAction
          variant="danger"
          errorText={text('signDraftFailed')}
          onAction={signing.discardDrafts}
        >
          {text('signDraftDiscard', { count: drafts.length })}
        </AlertDialogAction>
        {first !== undefined && (
          <AlertDialogAction
            variant="primary"
            onAction={() => {
              signing.cancel(drafts);
              void navigate({ to: PAGE, params: { id: visitId, prescriptionId: first.id } });
            }}
          >
            {text('signDraftOpen')}
          </AlertDialogAction>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
