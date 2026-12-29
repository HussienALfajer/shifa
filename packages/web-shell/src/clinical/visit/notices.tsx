// What the doctor must know above the note (slice A-07-11; `A07Visit`): no connection, a conflict, a
// note the server takes no more, another doctor's draft, an appointment that did not go on, a
// merged chart. The texts that never reached the server stay on the page to be copied.
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Button,
  Callout,
} from '@shifa/ui';
import { useState } from 'react';
import type { SessionView } from '../../session.ts';
import { type Visit, writesNotes } from '../data.ts';
import type { KeptOnDevice } from '../device/use-open-page.ts';
import { Panel } from '../panel.tsx';
import { momentOn, sectionTitle, useClinicalText } from '../text.ts';
import type { NoteView } from './note-saver.ts';

export function VisitNotices({
  visit,
  view,
  writing,
  online,
  session,
  kept,
  savedAt,
  onTeeth = false,
}: {
  visit: Visit;
  view: NoteView;
  writing: boolean;
  online: boolean;
  session: SessionView | undefined;
  kept: KeptOnDevice;
  /** The last save on the server. */
  savedAt: string;
  /** The teeth are in front, and say of themselves what they wait for and who writes on them. */
  onTeeth?: boolean;
}) {
  const text = useClinicalText();
  const conflicts = view.sections.filter((s) => s.conflict !== null);
  const { appointment, doctor, patient } = visit;
  const signed = visit.state === 'signed';
  return (
    <>
      {!online && writing && !onTeeth && (
        <Callout
          data-testid="visit-offline"
          tone="warning"
          icon="wifi-slash"
          title={text(kept.keeps ? 'keptTitle' : 'offlineTitle')}
        >
          {kept.keeps ? text('keptText', { time: momentOn(savedAt, visit) }) : text('offlineText')}
        </Callout>
      )}
      {writing && conflicts.length > 0 && (
        <Callout data-testid="visit-conflict" tone="danger" title={text('conflictTitle')}>
          {text('conflictText', {
            count: conflicts.length,
            sections: new Intl.ListFormat('ar', { type: 'conjunction' }).format(
              conflicts.map((s) => `«${sectionTitle(text, s.linkId)}»`),
            ),
          })}
        </Callout>
      )}
      {view.state.kind === 'refused' && <Refused visit={visit} view={view} kept={kept} />}
      {!visit.own && !signed && !visit.supportSession && !onTeeth && (
        <Callout tone="info" icon="eye" title={text('otherDoctorTitle', { name: doctor.name })}>
          {text(writesNotes(session) ? 'otherDoctorAddendum' : 'otherDoctorText')}
        </Callout>
      )}
      {appointment?.state === 'cancelled' && (
        <Callout tone="info" title={text('cancelledTitle')}>
          {text('cancelledText')}
        </Callout>
      )}
      {appointment?.state === 'no_show' && (
        <Callout tone="info" title={text('noShowTitle')}>
          {text('noShowText')}
        </Callout>
      )}
      {patient.mergedInto !== null && (
        <Callout
          tone="info"
          title={text('mergedTitle', { number: String(patient.mergedInto.fileNumber) })}
        >
          {text('mergedText')}
        </Callout>
      )}
    </>
  );
}

function Refused({ visit, view, kept }: { visit: Visit; view: NoteView; kept: KeptOnDevice }) {
  const text = useClinicalText();
  const signed = visit.state === 'signed';
  return (
    <>
      <Callout
        data-testid="visit-refused"
        tone="danger"
        title={text(signed ? 'refusedSignedTitle' : 'refusedTitle')}
      >
        {text(signed ? 'refusedSignedText' : 'refusedText')}
      </Callout>
      <UnsavedText view={view} kept={kept} />
    </>
  );
}

function DeleteKept({ onDelete }: { onDelete: () => Promise<void> }) {
  const text = useClinicalText();
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        startIcon="trash"
        onClick={() => {
          setAsking(true);
        }}
      >
        {text('keptDelete')}
      </Button>
      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent title={text('keptDeleteTitle')} description={text('keptDeleteText')}>
          <AlertDialogCancel>{text('back')}</AlertDialogCancel>
          <AlertDialogAction onAction={onDelete}>{text('keptDeleteConfirm')}</AlertDialogAction>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/** The words that never reached the server, to be copied; nothing when all did. */
export function UnsavedText({
  view,
  kept,
}: {
  view: Pick<NoteView, 'sections'>;
  kept: Pick<KeptOnDevice, 'keeps' | 'discard'>;
}) {
  const text = useClinicalText();
  const [deleted, setDeleted] = useState(false);
  const left = view.sections.filter((s) => s.unsaved && s.text.trim() !== '');
  if (left.length === 0 || deleted) return null;
  return (
    <Panel
      data-testid="visit-unsaved"
      title={text('unsavedCard')}
      caption={text(kept.keeps ? 'keptUnsavedText' : 'unsavedCardText')}
      action={
        kept.keeps && (
          <DeleteKept
            onDelete={async () => {
              await kept.discard();
              setDeleted(true);
            }}
          />
        )
      }
    >
      <dl className="m-0 flex flex-col gap-3">
        {left.map((s) => (
          <div key={s.linkId} className="flex flex-col gap-1">
            <dt className="text-caption font-medium text-text-muted">
              {sectionTitle(text, s.linkId)}
            </dt>
            <dd dir="auto" className="m-0 text-body leading-body break-words whitespace-pre-wrap">
              {s.text}
            </dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}
