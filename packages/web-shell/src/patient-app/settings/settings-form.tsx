// The body of «تطبيق المريض» (slice A-11b-06; `A11bAppSettings`): which papers appear by themselves, how
// far ahead «اقترب دورك» warns, and arriving by the code on the waiting-room screen. Saved whole; a
// colleague's newer version takes the place of what was chosen here, and says so.
import { NEAR_TURNS, PATIENT_APP_DEFAULTS } from '@shifa/contracts';
import { Button, Callout, Radio, RadioGroup, Switch } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { buttonLinkClass } from '../../admin/button-link.tsx';
import { fullDate } from '../../appointments/time.ts';
import { BRANCHES, useCapabilities } from '../../capabilities.ts';
import { Leave } from '../../clinical/leave.tsx';
import { Panel } from '../../clinical/panel.tsx';
import { latin, useClinicAppText } from '../text.ts';
import { type AppSettings, type Saved, useSaveAppSettings } from './data.ts';
import { KINDS, type Kind, sameValues, type Values, valuesOf } from './model.ts';

const KIND_WORD = {
  prescription: 'kindPrescription',
  sickLeave: 'kindSickLeave',
  medicalReport: 'kindMedicalReport',
  referral: 'kindReferral',
} as const satisfies Record<Kind, string>;

const SAID = {
  saved: { tone: 'success', title: 'settingsSaved', text: 'settingsSavedText' },
  stale: { tone: 'warning', title: 'settingsStaleTitle', text: 'settingsStaleText' },
  lost: { tone: 'danger', title: 'settingsLostTitle', text: 'settingsLostText' },
  refused: { tone: 'danger', title: 'settingsRefusedTitle', text: 'settingsRefusedText' },
} as const satisfies Record<Saved, unknown>;

interface PartProps {
  read: AppSettings;
  values: Values;
  locked: boolean;
  change: (next: Partial<Values>) => void;
}

function KindsCard({ read, values, locked, change }: PartProps) {
  const text = useClinicAppText();
  return (
    <Panel data-testid="app-kinds" title={text('kindsTitle')} caption={text('kindsText')}>
      {KINDS.map((kind) => (
        <Switch
          key={kind}
          checked={values.kinds[kind]}
          disabled={locked}
          description={values.kinds[kind] ? undefined : text('kindOff')}
          onCheckedChange={(on) => {
            change({ kinds: { ...values.kinds, [kind]: on } });
          }}
        >
          {text(KIND_WORD[kind])}
        </Switch>
      ))}
      <p className="m-0 text-caption leading-body text-text-muted">{text('kindsNote')}</p>
      <p className="m-0 text-caption leading-body text-text-muted">
        {read.appSince === null
          ? text('settingsNotBegun')
          : text('settingsSince', { date: latin(fullDate(read.appSince)) })}
      </p>
    </Panel>
  );
}

function NearCard({ values, locked, change }: PartProps) {
  const text = useClinicAppText();
  return (
    <Panel data-testid="app-near" title={text('nearTitle')} caption={text('nearText')}>
      <RadioGroup
        label={text('nearLabel')}
        orientation="horizontal"
        disabled={locked}
        value={String(values.nearDefault)}
        onValueChange={(value) => {
          change({ nearDefault: Number(value) });
        }}
      >
        {NEAR_TURNS.map((count) => (
          <Radio key={count} value={String(count)}>
            {text('nearChoice', { count })}
          </Radio>
        ))}
      </RadioGroup>
      <p className="m-0 text-caption leading-body text-text-muted">
        {text('nearNote', { count: PATIENT_APP_DEFAULTS.nearDefault })}
      </p>
    </Panel>
  );
}

function CheckInCard({ tenantId, read, values, locked, change }: PartProps & { tenantId: string }) {
  const text = useClinicAppText();
  const caps = useCapabilities(tenantId);
  const active = caps.data?.limits.find((l) => l.key === BRANCHES)?.used;
  // No screen anywhere: the code has nowhere to appear. What is on can still be switched off.
  const nowhere = typeof active === 'number' && active > 0 && read.branches.length >= active;
  return (
    <Panel data-testid="app-check-in" title={text('checkInTitle')} caption={text('checkInText')}>
      <Switch
        checked={values.selfCheckIn}
        disabled={locked || (nowhere && !values.selfCheckIn)}
        description={text(values.selfCheckIn ? 'checkInOn' : 'checkInOff')}
        onCheckedChange={(selfCheckIn) => {
          change({ selfCheckIn });
        }}
      >
        {text('checkInSwitch')}
      </Switch>
      {read.branches.length > 0 && (
        <Callout
          tone="info"
          title={text('checkInNoScreen', {
            branches: read.branches.map(({ name }) => name).join('، '),
          })}
          action={
            <Link to="/settings/screens" className={buttonLinkClass('secondary')}>
              {text('checkInScreens')}
            </Link>
          }
        >
          {text('checkInNoScreenText')}
        </Callout>
      )}
    </Panel>
  );
}

export function SettingsForm({
  tenantId,
  read,
  readOnly,
}: {
  tenantId: string;
  read: AppSettings;
  readOnly: boolean;
}) {
  const text = useClinicAppText();
  const { busy, save } = useSaveAppSettings(tenantId);
  const [edits, setEdits] = useState<Values | null>(null);
  const [said, setSaid] = useState<Saved | null>(null);
  const values = edits ?? valuesOf(read);
  const dirty = !sameValues(values, read);
  const change = (next: Partial<Values>) => {
    setSaid(null);
    setEdits({ ...values, ...next });
  };
  const send = async () => {
    setSaid(null);
    const answer = await save(read, values);
    if (answer === 'saved' || answer === 'stale') setEdits(null);
    setSaid(answer);
  };
  const parts = { read, values, locked: readOnly || busy, change };
  const notice = said === null ? null : SAID[said];
  return (
    <>
      {notice !== null && (
        <Callout tone={notice.tone} title={text(notice.title)}>
          {text(notice.text)}
        </Callout>
      )}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <KindsCard {...parts} />
        <div className="flex min-w-0 flex-col gap-5">
          <NearCard {...parts} />
          <CheckInCard tenantId={tenantId} {...parts} />
        </div>
      </div>
      <div>
        <Button
          variant="primary"
          loading={busy}
          disabled={readOnly || !dirty}
          onClick={() => void send()}
        >
          {text('settingsSave')}
        </Button>
      </div>
      <Leave dirty={dirty} />
    </>
  );
}
