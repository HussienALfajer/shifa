// «ما يراه المريض: مخطط الأسنان» (slice B-01-07; spec B-01b criteria 11, 12, 18;
// design/screens/dental-chart/clinic-*, send-*): what became of the copy, what changed in the mouth since,
// and sending it again or taking it back. Nothing goes by itself.
import type { Schemas } from '@shifa/api-client-ts';
import { Badge, type BadgeTone, Button, Callout, type IconName } from '@shifa/ui';
import { useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import type { Visit } from '../../clinical/data.ts';
import { Panel } from '../../clinical/panel.tsx';
import { type DentalText, nameOf, placeWords, useDentalText } from '../../clinical/teeth/text.ts';
import { isSupport } from '../../guard.ts';
import { ReadOnlyNote } from '../../support/support-banner.tsx';
import { AskDialog } from '../ask-dialog.tsx';
import { type ClinicAppText, momentWords, useClinicAppText } from '../text.ts';
import { isShown } from './badges.tsx';
import {
  REFUSAL_WORD,
  type Release,
  type ReleasedTeeth,
  type ReleaseRefusal,
  useTeethWrites,
} from './data.ts';

type Change = Schemas['TeethChange'];

const changeWords = (text: DentalText, c: Change) => {
  const status = c.planned ? 'planned' : 'existing';
  const what = `${nameOf(text, { item: c.item, status })} (${placeWords(text, c)})`;
  return text(`change_${c.how}`, { what });
};

/** What the patient's copy does not say, or says and no longer holds. */
export function Changes({ changes, text }: { changes: readonly Change[]; text: DentalText }) {
  return (
    <div
      data-testid="teeth-changes"
      className="flex flex-col gap-1 rounded-control bg-bg-surface-raised p-3 text-data leading-body"
    >
      <b className="font-semibold">{text('changes')}</b>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {changes.map((c) => {
          const words = changeWords(text, c);
          return <li key={words}>{words}</li>;
        })}
      </ul>
    </div>
  );
}

function badgeOf(text: DentalText, words: ClinicAppText, release: Release) {
  const { state, version, openedAt } = release;
  const look = (label: string, tone: BadgeTone, icon?: IconName) => ({ label, tone, icon });
  if (version === 0) return look(text('sendNone'), 'neutral');
  if (state === 'waiting_account') return look(words('releaseWaiting'), 'warning', 'clock');
  if (state !== 'shown') return look(text('sendWithdrawn'), 'neutral', 'eye-slash');
  return openedAt === null
    ? look(words('releaseShown'), 'info', 'eye')
    : look(words('releaseOpened'), 'success', 'check-circle');
}

/** Who reads the copy, as the sentences say it. */
type Sex = Visit['patient']['sex'];
type When = (at: string) => string;

const openedWords = (text: DentalText, when: When, release: Release, sex: Sex) => {
  const { openedAt, earlierOpenedAt } = release;
  if (openedAt !== null) return text('sentOpened', { at: when(openedAt), sex });
  return earlierOpenedAt === null
    ? text('sentNotOpened')
    : text('sentOpenedEarlier', { at: when(earlierOpenedAt), sex });
};
function withdrawWords(text: DentalText, when: When, release: Release, sex: Sex): string {
  if (release.state === 'waiting_account') return text('withdrawNoAccount', { sex });
  const { openedAt, earlierOpenedAt } = release;
  return [
    openedWords(text, when, release, sex),
    ...(openedAt === null && earlierOpenedAt === null ? [] : [text('withdrawSeen')]),
    text('withdrawGone'),
  ].join(' ');
}

function stateWords(text: DentalText, when: When, release: Release, sex: Sex): string {
  const { state, version, at } = release;
  if (version === 0 || at === null) return text('sendNotYet');
  if (state === 'waiting_account') return text('sentKept', { at: when(at), sex });
  if (state !== 'shown') return text('sentWithdrawn', { at: when(at) });
  return [
    version > 1
      ? text('sentAgainAt', { at: when(at), version: String(version) })
      : text('sentAt', { at: when(at) }),
    openedWords(text, when, release, sex),
  ].join(' ');
}

/** Before signing: nothing can be sent yet. */
export function TeethNotSigned() {
  const text = useDentalText();
  return (
    <Panel
      data-testid="release-teeth"
      title={text('sendCard')}
      action={<Badge tone="neutral">{text('sendNone')}</Badge>}
    >
      <p className="m-0 text-data leading-body">{text('sendBefore')}</p>
    </Panel>
  );
}

export function TeethCard({
  tenantId,
  visit,
  teeth,
  online,
  onSend,
}: {
  tenantId: string;
  visit: Visit;
  /** Null: nothing is on the chart. */
  teeth: ReleasedTeeth | null;
  online: boolean;
  onSend: () => void;
}) {
  const text = useDentalText();
  const words = useClinicAppText();
  const isHelper = isSupport(useSignedIn());
  const writes = useTeethWrites(tenantId, visit.id);
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<ReleaseRefusal | null>(null);
  if (teeth === null)
    return (
      <Panel
        data-testid="release-teeth"
        title={text('sendCard')}
        action={<Badge tone="neutral">{text('sendNone')}</Badge>}
      >
        <p className="m-0 text-data leading-body text-text-muted">{text('sendNothing')}</p>
      </Panel>
    );
  const { release, changes } = teeth;
  const { allowed } = release;
  const when = (at: string) => momentWords(words, at, visit.timeZone);
  const shown = isShown(release);
  const isChanged = shown && changes.length > 0;
  const isWaiting = release.state === 'waiting_account';
  const { sex } = visit.patient;
  const badge = badgeOf(text, words, release);
  const said = problem === null ? null : words(REFUSAL_WORD[problem]);

  const withdraw = async () => {
    setProblem(null);
    const why = await writes.withdraw(release.version);
    setProblem(why);
    if (why !== 'lost') setAsking(false);
  };
  return (
    <Panel
      data-testid="release-teeth"
      title={text('sendCard')}
      action={
        <Badge tone={badge.tone} {...(badge.icon === undefined ? {} : { icon: badge.icon })}>
          {badge.label}
        </Badge>
      }
    >
      {isChanged && (
        <>
          <Callout tone="warning" title={text('changedTitle')}>
            {text(isWaiting ? 'changedKept' : 'changedText', {
              at: when(release.at ?? ''),
              sex,
            })}
          </Callout>
          <Changes changes={changes} text={text} />
        </>
      )}
      {said !== null && !asking && <Callout tone="warning">{said}</Callout>}
      <p className="m-0 text-data leading-body">{stateWords(text, when, release, sex)}</p>
      <div className="flex flex-wrap items-center gap-2 empty:hidden">
        {(allowed.includes('show') || (isChanged && allowed.includes('edit'))) && (
          <Button variant="primary" disabled={!online} onClick={onSend}>
            {text(release.version === 0 ? 'send' : 'resend')}
          </Button>
        )}
        {shown && allowed.includes('hide') && (
          <Button
            variant="ghost"
            disabled={!online}
            onClick={() => {
              setProblem(null);
              setAsking(true);
            }}
          >
            {text('withdraw')}
          </Button>
        )}
      </div>
      {allowed.length === 0 && !isHelper && (
        <p className="m-0 text-caption leading-body text-text-muted">
          {text('sendOnlyDoctor', { doctor: visit.doctor.name })}
        </p>
      )}
      {isHelper && <ReadOnlyNote />}
      {asking && (
        <AskDialog
          title={text('withdrawTitle')}
          description={withdrawWords(text, when, release, sex)}
          back={text('cancel')}
          send={text('withdraw')}
          danger
          busy={writes.busy !== null}
          problem={said}
          onSend={() => void withdraw()}
          onClose={() => {
            setProblem(null);
            setAsking(false);
          }}
        />
      )}
    </Panel>
  );
}
