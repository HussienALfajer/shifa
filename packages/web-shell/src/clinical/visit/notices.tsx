// What the doctor must know above the note (slice A-07-11; `A07Visit`): no connection, a conflict, a
// note the server takes no more, another doctor's draft, an appointment that did not go on, a
// merged chart. The texts that never reached the server stay on the page to be copied.
import { Callout } from '@shifa/ui';
import type { SessionView } from '../../session.ts';
import { type Visit, writesNotes } from '../data.ts';
import { Panel } from '../panel.tsx';
import { sectionTitle, useClinicalText } from '../text.ts';
import type { NoteView } from './note-saver.ts';

export function VisitNotices({
  visit,
  view,
  writing,
  online,
  session,
}: {
  visit: Visit;
  view: NoteView;
  writing: boolean;
  online: boolean;
  session: SessionView | undefined;
}) {
  const text = useClinicalText();
  const conflicts = view.sections.filter((s) => s.conflict !== null);
  const { appointment, doctor, patient } = visit;
  const signed = visit.state === 'signed';
  return (
    <>
      {!online && writing && (
        <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
          {text('offlineText')}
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
      {view.state.kind === 'refused' && <Refused visit={visit} view={view} />}
      {!visit.own && !signed && !visit.supportSession && (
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

function Refused({ visit, view }: { visit: Visit; view: NoteView }) {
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
      <UnsavedText view={view} />
    </>
  );
}

/** The words that never reached the server, to be copied; nothing when all did. */
export function UnsavedText({ view }: { view: NoteView }) {
  const text = useClinicalText();
  const left = view.sections.filter((s) => s.unsaved && s.text.trim() !== '');
  if (left.length === 0) return null;
  return (
    <Panel
      data-testid="visit-unsaved"
      title={text('unsavedCard')}
      caption={text('unsavedCardText')}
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
