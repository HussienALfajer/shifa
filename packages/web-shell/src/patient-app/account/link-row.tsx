// One account that follows the chart (slice A-11b-06; `A11bAccount`): whose it is to the patient, how it
// was linked or how the patient agreed, what it sees, and what the server lets this member do.
import { Avatar, Badge, Button } from '@shifa/ui';
import type { PatientChart } from '../../patients/data.ts';
import { shortDate } from '../../patients/format.ts';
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
    'aria-label': text('actionsOf', { action: label, name: holder }),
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
        {link.phoneChangedAt !== null && (
          <Badge tone="warning" icon="phone">
            {text('phoneChangedBadge')}
          </Badge>
        )}
        <Badge tone={seesFile ? 'success' : 'neutral'} icon={seesFile ? 'eye' : 'calendar'}>
          {text(seesFile ? 'seesFile' : 'seesAppointments')}
        </Badge>
        {link.allowed.includes('record_consent') && (
          <Button variant="primary" size="sm" startIcon="check" {...press('consent', consent)}>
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
