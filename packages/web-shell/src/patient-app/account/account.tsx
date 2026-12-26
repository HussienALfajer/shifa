// «حساب المريض» in the chart's «البيانات» (slice A-11b-06; `A11bAccount`, approved 2026-12-24; spec A-11b
// criteria 10 to 12, 64 to 66, 74): who follows the chart from the app and what they see; after three
// failed tries the three ways on; what changed since (another phone, a merge, the child of age).
// A member without the key learns only that somebody follows; a support session only how many. The
// clinic never sees the account's other people or clinics.
import { Button, Callout, QrCode, SkeletonGroup, SkeletonText } from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { Outcome } from '../../clinical/prescription/issue-dialog.tsx';
import { isSupport } from '../../guard.ts';
import { ChartCard } from '../../patients/chart/cards.tsx';
import type { PatientChart } from '../../patients/data.ts';
import { ageOf, nationalPhone, shortDate } from '../../patients/format.ts';
import { type ClinicAppText, latin, useClinicAppText } from '../text.ts';
import {
  type AccountRefusal,
  type AppLink,
  type AppLinkAttempt,
  type AppLinkCard,
  useAccountWrites,
  useAppLinks,
} from './data.ts';
import { ConsentDialog, EndDialog, LinkDialog, StopDialog } from './dialogs.tsx';
import { type Asked, holderOf, LinkRow, OtherPhone } from './link-row.tsx';

type Asking = { kind: Asked; link: AppLink } | { kind: 'link'; attempt: AppLinkAttempt };
interface Said {
  tone: 'success' | 'warning';
  title: string;
  words: string;
}

const ADULT_YEARS = 18;

function GetTheApp({ link }: { link: string }) {
  const text = useClinicAppText();
  return (
    <div className="flex flex-wrap items-center gap-4">
      <QrCode value={link} label={text('qrLabel')} />
      <div className="flex min-w-0 flex-1 basis-(--shifa-width-37-5) flex-col gap-1">
        <strong className="text-data leading-body font-semibold">{text('qrTitle')}</strong>
        <span className="text-caption leading-body text-text-muted">{text('qrText')}</span>
      </div>
    </div>
  );
}

function Attempt({
  attempt,
  disabled,
  onLink,
  onEdit,
}: {
  attempt: AppLinkAttempt;
  disabled: boolean;
  onLink: () => void;
  onEdit: (() => void) | null;
}) {
  const text = useClinicAppText();
  const tail = latin(attempt.phoneTail);
  const year = attempt.mismatch === 'birth_year';
  return (
    <div className="flex flex-col gap-3" data-testid="app-attempt">
      <Callout tone="warning" icon="info" title={text('attemptTitle')}>
        {text(attempt.samePhone ? 'attemptSamePhone' : 'attemptOtherPhone', { tail })}{' '}
        {text(year ? 'attemptBirthYear' : 'attemptSex')}
      </Callout>
      <strong className="text-data leading-body font-semibold">{text('attemptAsk')}</strong>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          size="sm"
          startIcon="check"
          disabled={disabled}
          onClick={onLink}
        >
          {text('attemptLink')}
        </Button>
        {onEdit !== null && (
          <>
            <Button
              variant="secondary"
              size="sm"
              startIcon="pencil"
              disabled={disabled}
              onClick={onEdit}
            >
              {text(year ? 'attemptFixYear' : 'attemptFixSex')}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              startIcon="phone"
              disabled={disabled}
              onClick={onEdit}
            >
              {text('attemptFixPhone')}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

/** What changed since the links were made, said before they are read. */
function Changes({
  chart,
  card,
  onEdit,
}: {
  chart: PatientChart;
  card: AppLinkCard;
  onEdit: (() => void) | null;
}) {
  const text = useClinicAppText();
  const { sex } = chart;
  const moved = card.items.flatMap((l) => (l.phoneChangedAt === null ? [] : [l.phoneChangedAt]));
  const last = moved.sort().at(-1);
  // The one whose number is offered below is warned of there.
  const isOffered = (l: AppLink) =>
    card.provenPhone !== null && l.why === 'holder' && l.phoneChangedAt === null;
  const others = card.items.filter((l) => l.otherPhone && !isOffered(l));
  return (
    <>
      {others.map((link) => (
        <OtherPhone key={link.id} chart={chart} link={link} />
      ))}
      {card.provenPhone !== null && (
        <Callout
          tone="info"
          icon="phone"
          title={text('provenPhoneTitle', { sex, phone: latin(nationalPhone(card.provenPhone)) })}
          action={
            onEdit !== null && (
              <Button variant="secondary" size="sm" startIcon="pencil" onClick={onEdit}>
                {text('provenPhoneFix')}
              </Button>
            )
          }
        >
          {text('provenPhoneText', { sex, phone: latin(nationalPhone(chart.contactPhone)) })}
        </Callout>
      )}
      {last !== undefined && (
        <Callout
          tone="info"
          icon="phone"
          title={text('phoneChangedTitle', { date: shortDate(last) })}
        >
          {text('phoneChangedText')}
        </Callout>
      )}
      {card.mergedFrom !== null && (
        <Callout
          tone="warning"
          icon="users"
          title={text('mergedTitle', { number: String(card.mergedFrom) })}
        >
          {text('mergedText')}
        </Callout>
      )}
      {card.turned18On !== null && (
        <Callout
          tone="info"
          icon="calendar"
          title={text('turnedAdultTitle', {
            sex,
            patient: chart.givenName,
            date: shortDate(card.turned18On),
          })}
        >
          {text('turnedAdultText', { sex })}
        </Callout>
      )}
    </>
  );
}

/** Why the papers of these links are as they are: a parent's of a child, or an adult's alone. */
function noteOf(text: ClinicAppText, chart: PatientChart, card: AppLinkCard): string | null {
  const values = { sex: chart.sex, patient: chart.givenName };
  const age = ageOf(chart.birthDate);
  const adult = age.unit === 'years' && age.value >= ADULT_YEARS;
  if (!adult) return card.items.length > 1 ? text('childNote', values) : null;
  const waits = card.items.some((l) => l.relation !== 'self' && l.file !== 'open');
  return waits && card.turned18On === null ? text('adultNote', values) : null;
}

const CHANGED = {
  changed: 'changedText',
  gone: 'attemptGone',
  minor: 'minorNoConsent',
  phone: 'otherPhoneNoConsent',
  lost: 'lost',
  refused: 'refused',
} as const satisfies Record<AccountRefusal, string>;

function doneWords(text: ClinicAppText, chart: PatientChart, asking: Asking): Said {
  const { sex, givenName: patient } = chart;
  if (asking.kind === 'link') {
    const age = ageOf(chart.birthDate);
    const adult = age.unit === 'years' && age.value >= ADULT_YEARS;
    return {
      tone: 'success',
      title: text('linkedTitle', { patient }),
      words: text(adult ? 'linkedTextConsent' : 'linkedText'),
    };
  }
  const values = { sex, patient, holder: holderOf(text, asking.link) };
  const [title, words] = (
    {
      consent: ['consentedTitle', 'consentedText'],
      stop: ['stoppedTitle', 'stoppedText'],
      end: ['endedTitle', 'endedText'],
    } as const
  )[asking.kind];
  return { tone: 'success', title: text(title, values), words: text(words, values) };
}

function Managed({
  tenantId,
  chart,
  card,
  onEdit,
}: {
  tenantId: string;
  chart: PatientChart;
  card: AppLinkCard;
  onEdit: (() => void) | null;
}) {
  const text = useClinicAppText();
  const online = useOnline();
  const writes = useAccountWrites(tenantId, chart.id);
  const [asking, setAsking] = useState<Asking | null>(null);
  const [said, setSaid] = useState<Said | null>(null);
  const note = noteOf(text, chart, card);
  const ask = (next: Asking) => {
    setSaid(null);
    setAsking(next);
  };
  const dialog = asking && {
    chart,
    writes,
    onClose: () => {
      setAsking(null);
    },
    onDone: () => {
      setSaid(doneWords(text, chart, asking));
      setAsking(null);
    },
    onChanged: (why: AccountRefusal) => {
      setSaid({ tone: 'warning', title: text('changedTitle'), words: text(CHANGED[why]) });
      setAsking(null);
    },
  };
  return (
    <>
      {said !== null && (
        <Outcome key={said.title}>
          <Callout tone={said.tone} title={said.title} data-testid="account-said">
            {said.words}
          </Callout>
        </Outcome>
      )}
      <Changes chart={chart} card={card} onEdit={onEdit} />
      {card.attempt !== null && (
        <Attempt
          attempt={card.attempt}
          disabled={!online}
          onLink={() => {
            if (card.attempt !== null) ask({ kind: 'link', attempt: card.attempt });
          }}
          onEdit={onEdit}
        />
      )}
      {card.items.length > 0 && (
        <ul
          aria-label={text('accountFollowers')}
          className="m-0 flex list-none flex-col divide-y divide-border-default p-0"
        >
          {card.items.map((link) => (
            <LinkRow
              key={link.id}
              chart={chart}
              link={link}
              disabled={!online}
              onAsk={(kind) => {
                ask({ kind, link });
              }}
            />
          ))}
        </ul>
      )}
      {note !== null && <Caption>{note}</Caption>}
      {card.items.length === 0 && card.attempt === null && (
        <>
          <Caption>{text('accountNobody')}</Caption>
          {card.appQr !== null && <GetTheApp link={card.appQr} />}
        </>
      )}
      {!online && <Caption>{text('offlineAction')}</Caption>}
      {dialog && asking.kind === 'consent' && <ConsentDialog link={asking.link} {...dialog} />}
      {dialog && asking.kind === 'stop' && <StopDialog link={asking.link} {...dialog} />}
      {dialog && asking.kind === 'end' && <EndDialog link={asking.link} {...dialog} />}
      {dialog && asking.kind === 'link' && <LinkDialog attempt={asking.attempt} {...dialog} />}
    </>
  );
}

const Caption = ({ children }: { children: ReactNode }) => (
  <p className="m-0 text-caption leading-body text-text-muted">{children}</p>
);

export function AccountCard({
  chart,
  muted,
  onEdit,
}: {
  chart: PatientChart;
  muted: boolean;
  /** Opens the chart's form, where a birth year and a phone are corrected; null: not this member's. */
  onEdit: (() => void) | null;
}) {
  const text = useClinicAppText();
  const session = useSignedIn();
  const tenantId = session?.tenantId ?? '';
  const read = useAppLinks(tenantId, chart.id, true);
  const links = read.data;
  // Nobody follows it, and this member links nobody: there is nothing to say.
  if (links && !links.linked && links.card === null && links.count === null) return null;
  let body: ReactNode;
  if (links === undefined)
    body = read.isError ? (
      <Callout
        tone="danger"
        action={
          <Button variant="secondary" size="sm" onClick={() => void read.refetch()}>
            {text('retry')}
          </Button>
        }
      >
        {text('accountFailed')}
      </Callout>
    ) : (
      <SkeletonGroup label={text('accountLoading')}>
        <SkeletonText lines={3} />
      </SkeletonGroup>
    );
  else if (links.card !== null)
    body = <Managed tenantId={tenantId} chart={chart} card={links.card} onEdit={onEdit} />;
  else if (links.count !== null && isSupport(session))
    body = (
      <>
        <p className="m-0 text-data leading-body">
          {text('accountSupportCount', { count: links.count })}
        </p>
        <Caption>{text('accountSupportText')}</Caption>
      </>
    );
  else body = <Caption>{text('accountLinkedOnly')}</Caption>;
  return (
    <section aria-label={text('accountTitle')} data-testid="app-account">
      <ChartCard title={text('accountTitle')} description={text('accountText')} muted={muted}>
        {body}
      </ChartCard>
    </section>
  );
}
