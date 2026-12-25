// «ملخص الزيارة للمريض» in a signed visit (slice A-11b-06; `A11bRelease`; spec A-11b criteria 21, 22, 53,
// 54, 70): nothing is sent before the doctor looks at it; what was sent, whether it was opened, an
// edit that takes its place, and taking it back. Another member reads; only its doctor changes it.
import { Button, Callout } from '@shifa/ui';
import { useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { dayIn, fullDate } from '../../appointments/time.ts';
import type { Visit } from '../../clinical/data.ts';
import { Nothing, Panel } from '../../clinical/panel.tsx';
import { Outcome } from '../../clinical/prescription/issue-dialog.tsx';
import { isSupport } from '../../guard.ts';
import { holds } from '../../patients/data.ts';
import { ReadOnlyNote } from '../../support/support-banner.tsx';
import { AskDialog } from '../ask-dialog.tsx';
import { type ClinicAppText, momentWords, useClinicAppText } from '../text.ts';
import { isShown, ReleaseBadge } from './badges.tsx';
import {
  REFUSAL_WORD,
  type Release,
  type ReleaseRefusal,
  type SummaryWords,
  useSummaryWrites,
  type VisitRelease,
} from './data.ts';
import { SummaryEditor } from './editor.tsx';
import { PhonePreview } from './preview.tsx';

/** «عُدّل»: a version after one the patient may have read. */
const isEdited = ({ version, earlierOpenedAt }: Release) => version > 1 || earlierOpenedAt !== null;

function captionOf(text: ClinicAppText, release: Release | undefined, zone: string): string {
  if (release === undefined || release.at === null) return text('summaryBefore');
  const at = momentWords(text, release.at, zone);
  if (!isShown(release)) return text('summaryWithdrawnAt', { at });
  if (release.state === 'waiting_account') return text('summarySavedAt', { at });
  return text(isEdited(release) ? 'summaryEditedAt' : 'summarySentAt', { at });
}

type Done = 'sent' | 'kept' | 'again' | 'withdrawn';

function doneWords(
  text: ClinicAppText,
  { sex }: Visit['patient'],
  zone: string,
  done: Done,
  release: Release | undefined,
): [string, string] {
  switch (done) {
    case 'sent':
      return [text('summarySentTitle', { sex }), text('summarySentText')];
    case 'kept':
      return [text('summarySavedTitle'), text('summarySavedText', { sex })];
    case 'again':
      return [text('summaryResentTitle'), text('summaryResentText')];
    case 'withdrawn': {
      const opened = release?.openedAt ?? release?.earlierOpenedAt ?? null;
      return [
        text('summaryWithdrawnTitle'),
        opened === null
          ? text('summaryWithdrawnText')
          : text('summaryWithdrawnOpened', { at: momentWords(text, opened, zone) }),
      ];
    }
  }
}

export function SummaryCard({
  tenantId,
  visit,
  read,
  online,
}: {
  tenantId: string;
  visit: Visit;
  read: VisitRelease;
  online: boolean;
}) {
  const text = useClinicAppText();
  const session = useSignedIn();
  const support = isSupport(session);
  const writes = useSummaryWrites(tenantId, visit.id);
  const [open, setOpen] = useState<{ start: SummaryWords; prepared: boolean } | null>(null);
  const [asking, setAsking] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const [problem, setProblem] = useState<ReleaseRefusal | null>(null);
  const zone = visit.timeZone;
  const { sex, displayName } = visit.patient;
  const { summary } = read;
  const release = summary?.release;
  // Before anything was sent no answer lists what is allowed: it is the visit's own doctor's.
  const mine = visit.own && !support && holds(session, 'clinical.release');
  const may = (action: Release['allowed'][number]) =>
    release === undefined ? mine : release.allowed.includes(action);
  const shown = release !== undefined && isShown(release);
  const opened = release?.openedAt ?? release?.earlierOpenedAt ?? null;
  const day = (at: string) => fullDate(dayIn(at, zone));
  const about = [displayName, visit.doctor.name, day(visit.createdAt)].join(' · ');
  const said = problem === null ? null : text(REFUSAL_WORD[problem]);

  const begin = async () => {
    setDone(null);
    setProblem(null);
    if (summary !== null) {
      const { found, todo, followUp } = summary;
      setOpen({ start: { found, todo, followUp }, prepared: false });
      return;
    }
    const answer = await writes.prepare();
    if (typeof answer === 'string') setProblem(answer);
    else setOpen({ start: answer, prepared: true });
  };
  const send = async (words: SummaryWords) => {
    setProblem(null);
    const why = await writes.send(words, release?.version ?? 0);
    if (why !== null) {
      setProblem(why);
      return;
    }
    setOpen(null);
    setDone(read.account === 'none' ? 'kept' : shown ? 'again' : 'sent');
  };
  const withdraw = async () => {
    setProblem(null);
    const why = await writes.withdraw(release?.version ?? 1);
    setProblem(why);
    if (why === 'lost') return;
    setAsking(false);
    if (why === null) setDone('withdrawn');
  };

  if (open !== null)
    return (
      <Panel
        data-testid="release-summary"
        title={text('summaryTitle')}
        caption={text('summaryReview')}
      >
        <SummaryEditor
          visit={visit}
          start={open.start}
          prepared={open.prepared}
          account={read.account}
          about={about}
          edited={shown ? day(new Date().toISOString()) : null}
          online={online}
          busy={writes.busy !== null}
          problem={said}
          onSend={(words) => void send(words)}
          onClose={() => {
            setProblem(null);
            setOpen(null);
          }}
        />
      </Panel>
    );

  const words = done === null ? null : doneWords(text, visit.patient, zone, done, release);
  return (
    <Panel
      data-testid="release-summary"
      title={text('summaryTitle')}
      caption={captionOf(text, release, zone)}
    >
      {words !== null && (
        <Outcome key={done}>
          <Callout tone="success" title={words[0]}>
            {words[1]}
          </Callout>
        </Outcome>
      )}
      {said !== null && !asking && <Callout tone="warning">{said}</Callout>}
      {read.addendumAfter !== null && shown && (
        <Callout tone="warning" icon="info" title={text('summaryAddendumTitle')}>
          {text('summaryAddendumText', { sex })}
        </Callout>
      )}
      {release === undefined ? (
        may('show') ? (
          <p className="m-0 text-data leading-body">{text('summaryBeforeText', { sex })}</p>
        ) : (
          <Nothing>{text('summaryNone')}</Nothing>
        )
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <ReleaseBadge release={release} />
            {release.state === 'shown' && release.openedAt !== null && (
              <span className="text-caption leading-body text-text-muted">
                {momentWords(text, release.openedAt, zone)}
              </span>
            )}
          </div>
          {shown && summary !== null && (
            <PhonePreview
              words={summary}
              about={about}
              edited={isEdited(release) && release.at !== null ? day(release.at) : null}
            />
          )}
          {release.state === 'shown' &&
            release.openedAt === null &&
            release.earlierOpenedAt !== null && (
              <p className="m-0 text-caption leading-body text-text-muted">
                {text('summaryEarlier', {
                  sex,
                  at: momentWords(text, release.earlierOpenedAt, zone),
                })}
              </p>
            )}
        </>
      )}
      <div className="flex flex-wrap items-center gap-2 empty:hidden">
        {release === undefined && may('show') && (
          <Button
            variant="primary"
            startIcon="eye"
            loading={writes.busy === 'prepare'}
            disabled={!online}
            onClick={() => void begin()}
          >
            {text('summaryPrepare')}
          </Button>
        )}
        {release !== undefined && (shown ? may('edit') : may('show')) && (
          <Button
            variant="secondary"
            {...(shown ? { startIcon: 'pencil' as const } : {})}
            disabled={!online}
            onClick={() => void begin()}
          >
            {text(
              !shown
                ? 'summarySendAgain'
                : release.state === 'shown'
                  ? 'summaryEditAgain'
                  : 'summaryEdit',
            )}
          </Button>
        )}
        {release !== undefined && shown && may('hide') && (
          <Button
            variant="ghost"
            disabled={!online}
            onClick={() => {
              setDone(null);
              setProblem(null);
              setAsking(true);
            }}
          >
            {text(release.state === 'shown' ? 'summaryWithdraw' : 'summaryDontShow')}
          </Button>
        )}
      </div>
      {release?.allowed.length === 0 && !support && (
        <p className="m-0 text-caption leading-body text-text-muted">
          {text('summaryOnlyDoctor', { name: visit.doctor.name })}
        </p>
      )}
      {support && <ReadOnlyNote />}
      {asking && (
        <AskDialog
          title={text('withdrawTitle')}
          description={
            opened === null
              ? text('withdrawNotOpened')
              : text('withdrawOpened', { sex, at: momentWords(text, opened, zone) })
          }
          send={text('withdrawSend')}
          danger
          busy={writes.busy === 'withdraw'}
          problem={said}
          onSend={() => void withdraw()}
          onClose={() => {
            setProblem(null);
            setAsking(false);
          }}
        >
          <p className="m-0">{text('withdrawText')}</p>
        </AskDialog>
      )}
    </Panel>
  );
}
