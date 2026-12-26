// One account that follows the chart (slice A-11b-06; `A11bAccount`): whose it is to the patient, how it
// was linked or how the patient agreed, what it sees, and what the server lets this member do.
import { Avatar, Badge, Button, Callout } from '@shifa/ui';
import type { PatientChart } from '../../patients/data.ts';
import { nationalPhone, shortDate } from '../../patients/format.ts';
import { type ClinicAppText, latin, useClinicAppText } from '../text.ts';
import type { AppLink } from './data.ts';

const RELATION = {
  self: 'relationSelf',
  child: 'relationChild',
  parent: 'relationParent',
  spouse: 'relationSpouse',
  sibling: 'relationSibling',
  other: 'relationOther',
} as const satisfies Record<AppLink['relation'], string>;

export const holderOf = (text: ClinicAppText, link: AppLink) =>
  link.holderName ?? text('accountNoName');

function howWords(text: ClinicAppText, chart: PatientChart, link: AppLink): string {
  const { consent, linkedBy } = link;
  if (consent !== null && link.file === 'open') {
    const values = {
      sex: chart.sex,
      patient: chart.givenName,
      date: shortDate(consent.at),
      name: consent.byName,
    };
    if (consent.way === 'own_phone') return text('consentOwnPhone', values);
    return text(consent.byName === null ? 'consentInPerson' : 'consentInPersonBy', values);
  }
  const values = { date: shortDate(link.since), name: linkedBy.name };
  if (linkedBy.how === 'self') return text('linkedSelf', values);
  return text(linkedBy.name === null ? 'linkedStaff' : 'linkedStaffBy', values);
}

/**
 * The patient's own account, or the parent's that a child's chart is linked to, has a number that the
 * chart has not (ADR-0069). It may be somebody else's, so no way leads from here to writing that number
 * into the chart: reception asks for a paper first.
 */
export function OtherPhone({ chart, link }: { chart: PatientChart; link: AppLink }) {
  const text = useClinicAppText();
  const phone = latin(nationalPhone(chart.contactPhone));
  const { sex } = chart;
  const isOwn = link.relation === 'self';
  const intro =
    link.file === 'open'
      ? text('otherPhoneTextOpen')
      : isOwn
        ? text('otherPhoneText', { sex })
        : text('otherPhoneTextChild');
  const last = link.allowed.includes('record_consent')
    ? 'otherPhoneThen'
    : link.allowed.includes('stop_file')
      ? 'otherPhoneElseStop'
      : 'otherPhoneElseEnd';
  const steps = [
    isOwn ? text('otherPhoneAsk', { sex }) : text('otherPhoneAskChild'),
    text('otherPhoneFix'),
    text(last),
  ];
  return (
    <Callout
      tone="warning"
      icon="phone"
      title={
        link.phoneTail === null
          ? text('otherPhoneNone', { phone })
          : text('otherPhoneTitle', { phone, tail: latin(link.phoneTail) })
      }
      data-testid="other-phone"
    >
      {intro}
      <ol className="m-0 flex list-decimal flex-col gap-1 ps-5">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </Callout>
  );
}

export type Asked = 'consent' | 'stop' | 'end';

export function LinkRow({
  chart,
  link,
  disabled,
  onAsk,
}: {
  chart: PatientChart;
  link: AppLink;
  disabled: boolean;
  onAsk: (what: Asked) => void;
}) {
  const text = useClinicAppText();
  const holder = holderOf(text, link);
  const seesFile = link.file === 'open';
  const press = (what: Asked, label: string) => ({
    disabled,
    // Two accounts in one card: each button says whose it is.
    'aria-label': `${label}: ${holder}`,
    onClick: () => {
      onAsk(what);
    },
  });
  const consent = text('recordConsent', { patient: chart.givenName });
  return (
    <li
      data-testid="app-link"
      className="flex flex-wrap items-start gap-3 py-3 first:pt-0 last:pb-0"
    >
      <Avatar name={holder} size="md" />
      <div className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-col gap-1">
        <span className="text-body leading-heading font-semibold">{holder}</span>
        <span className="text-data leading-body">
          {text(RELATION[link.relation], { sex: chart.sex })}
          {link.phoneTail !== null &&
            ` · ${text('accountPhoneTail', { tail: latin(link.phoneTail) })}`}
        </span>
        <span className="text-caption leading-body text-text-muted">
          {howWords(text, chart, link)}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {link.phoneChangedAt !== null && !link.otherPhone && (
          <Badge tone="warning" icon="phone">
            {text('phoneChangedBadge')}
          </Badge>
        )}
        {link.otherPhone && (
          <Badge tone="warning" icon="phone">
            {text('otherPhoneBadge')}
          </Badge>
        )}
        <Badge tone={seesFile ? 'success' : 'neutral'} icon={seesFile ? 'eye' : 'calendar'}>
          {text(seesFile ? 'seesFile' : 'seesAppointments')}
        </Badge>
        {link.allowed.includes('record_consent') && (
          <Button
            // Not the first thing to do while the number is another.
            variant={link.otherPhone ? 'secondary' : 'primary'}
            size="sm"
            startIcon="check"
            {...press('consent', consent)}
          >
            {consent}
          </Button>
        )}
        {link.allowed.includes('stop_file') && (
          <Button
            variant="secondary"
            size="sm"
            startIcon="eye-slash"
            {...press('stop', text('stopFile'))}
          >
            {text('stopFile')}
          </Button>
        )}
        {link.allowed.includes('end') && (
          <Button variant="ghost" size="sm" {...press('end', text('endLink'))}>
            {text('endLink')}
          </Button>
        )}
      </div>
    </li>
  );
}
