// «عنوان الصفحة العامة» of a clinic on admin web (slice A-11a-03; `A11Address`, approved 2026-12-24;
// spec A-11a criterion 7): after the first publishing only the platform changes the address, with a
// reason in its log. The old one leads visitors to the new one for 12 months, so posters keep working.
import type { Schemas } from '@shifa/api-client-ts';
import {
  addressProblem,
  cleanAddress,
  PUBLIC_RULES,
  publicSiteSuffix,
  VERIFICATION_RULES,
} from '@shifa/contracts';
import { Button, Callout, Input, Textarea } from '@shifa/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { dayDate } from '../auth/dates.ts';
import { clinicalResult } from '../clinical/data.ts';
import { useShell } from '../providers.tsx';
import { Confirm } from '../public-page/confirm.tsx';
import { FRESH, type Refused, refusedOf, useCommandId } from '../public-page/data.ts';
import { useVerificationText } from '../verification/text.ts';
import type { ClinicDetail } from './data.ts';
import { TabCard, TabFailed, TabLoading } from './tab-parts.tsx';

type PublicAddress = Schemas['ClinicPublicAddress'];

const addressKey = (id: string) => ['platform', 'clinic-address', id] as const;

/** The day the address it has today stops leading to a new one. */
const oldUntil = (): string => {
  const day = new Date();
  day.setMonth(day.getMonth() + PUBLIC_RULES.redirectMonths);
  return dayDate(day.getTime());
};

function Whole({ label, value, strong }: { label: string; value: string; strong: boolean }) {
  return (
    <p className="m-0 flex min-w-0 flex-wrap items-center gap-2 text-caption leading-body text-text-muted">
      {label}
      <bdi
        dir="ltr"
        className={`text-data break-all text-text-default ${strong ? 'font-semibold' : ''}`}
      >
        {value}
      </bdi>
    </p>
  );
}

type Problem = 'shape' | 'reserved' | 'same' | 'taken' | null;
const PROBLEM = {
  shape: 'addrRule',
  reserved: 'addrReserved',
  same: 'addrSame',
  taken: 'addrTaken',
} as const;
const RULE = { min: PUBLIC_RULES.addressMin, max: PUBLIC_RULES.addressMax };

function ChangeForm({
  clinic,
  now,
  onChanged,
  onStale,
  onBack,
}: {
  clinic: ClinicDetail;
  now: PublicAddress & { address: string };
  onChanged: (next: PublicAddress) => void;
  onStale: () => void;
  onBack: () => void;
}) {
  const text = useVerificationText();
  const { shell } = useShell();
  const command = useCommandId();
  const [typed, setTyped] = useState('');
  const [reason, setReason] = useState('');
  const [tried, setTried] = useState(false);
  const [refusedName, setRefusedName] = useState<{ address: string; why: Problem } | null>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<Refused | null>(null);
  const suffix = publicSiteSuffix(now.site);
  const address = cleanAddress(typed);

  let problem: Problem = null;
  if (address === '') problem = tried ? 'shape' : null;
  else if (address === now.address) problem = 'same';
  else problem = addressProblem(address);
  if (problem === null && refusedName?.address === address) problem = refusedName.why;
  const noReason = tried && reason.trim() === '';

  const send = async () => {
    const why = reason.trim();
    setBusy(true);
    setRefused(null);
    const commandId = command.of([now.version, address, why]);
    const result = await clinicalResult(() =>
      shell.api.PUT('/platform/clinics/{id}/public-address', {
        params: { path: { id: clinic.id } },
        body: { commandId, expectVersion: now.version, address, reason: why },
      }),
    );
    setBusy(false);
    if (result.kind === 'noAnswer') {
      setRefused('lost');
      return;
    }
    command.settled();
    if (result.kind === 'ok') {
      onChanged(result.value);
      return;
    }
    if (result.code === 'stale' || result.code === 'not_published') {
      onStale();
      return;
    }
    const said = result.error.details?.find((d) => d.path === 'body.address')?.reason;
    if (result.code === 'address_taken' || said !== undefined) {
      // The field says it: the question closes and what was typed stays.
      setRefusedName({
        address,
        why:
          said === 'reserved' || said === 'shape'
            ? said
            : said === 'nothing_changed'
              ? 'same'
              : 'taken',
      });
      setAsking(false);
      return;
    }
    setRefused(refusedOf(result));
  };

  return (
    <>
      <Whole label={text('addrNow')} value={`${now.address}${suffix}`} strong={false} />
      <Input
        label={text('addrNew')}
        dir="ltr"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        autoComplete="off"
        maxLength={60}
        value={typed}
        onValueChange={setTyped}
        error={problem === null ? undefined : text(PROBLEM[problem], RULE)}
        hint={problem === null ? text('addrRule', RULE) : undefined}
      />
      {address !== '' && problem === null && (
        <Whole label={text('addrWillBe')} value={`${address}${suffix}`} strong />
      )}
      <Textarea
        label={text('reason')}
        hint={text('addrReasonHint', { max: VERIFICATION_RULES.reasonMax })}
        maxLength={VERIFICATION_RULES.reasonMax}
        value={reason}
        onValueChange={setReason}
        error={noReason ? text('addrReasonError') : undefined}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="primary"
          onClick={() => {
            setTried(true);
            if (address === '' || problem !== null || reason.trim() === '') return;
            setRefused(null);
            setAsking(true);
          }}
        >
          {text('addrGoOn')}
        </Button>
        <Button variant="ghost" onClick={onBack}>
          {text('back')}
        </Button>
      </div>
      {asking && (
        <Confirm
          title={text('addrAskTitle')}
          about={clinic.name}
          action={text('addrChange')}
          busy={busy}
          refused={refused}
          onGo={() => void send()}
          onClose={() => {
            setAsking(false);
            setRefused(null);
          }}
        >
          <dl className="m-0 flex flex-col gap-2">
            {(
              [
                [text('addrFrom'), now.address],
                [text('addrTo'), address],
              ] as const
            ).map(([label, name]) => (
              <div key={label} className="flex gap-4">
                <dt className="w-(--shifa-width-14) shrink-0 text-text-muted">{label}</dt>
                <dd
                  className={`m-0 min-w-0 flex-1 break-all ${name === address ? 'font-semibold' : ''}`}
                >
                  <bdi dir="ltr">{`${name}${suffix}`}</bdi>
                </dd>
              </div>
            ))}
          </dl>
          <Callout tone="info" title={text('addrAskWarn', { months: PUBLIC_RULES.redirectMonths })}>
            {text('addrAskText', { date: oldUntil() })}
          </Callout>
        </Confirm>
      )}
    </>
  );
}

export function PublicAddressCard({ clinic }: { clinic: ClinicDetail }) {
  const text = useVerificationText();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const [changing, setChanging] = useState(false);
  const [note, setNote] = useState<'done' | 'stale' | null>(null);
  const read = useQuery({
    queryKey: addressKey(clinic.id),
    queryFn: async (): Promise<PublicAddress> => {
      const { data } = await shell.api.GET('/platform/clinics/{id}/public-address', {
        params: { path: { id: clinic.id } },
      });
      if (!data) throw new Error('GET /platform/clinics/:id/public-address failed');
      return data;
    },
    ...FRESH,
  });
  const now = read.data;
  if (!now)
    return read.isError ? <TabFailed retry={read.refetch} /> : <TabLoading label="clinicLoading" />;
  const { address, site, redirectsUntil } = now;
  if (address === null)
    return (
      <TabCard title={text('addrTitle')}>
        <p className="m-0 text-data leading-body text-text-muted">{text('addrNone')}</p>
      </TabCard>
    );
  const until = redirectsUntil === null ? null : Date.parse(redirectsUntil);
  const leads =
    until === null
      ? null
      : text(until > Date.now() ? 'addrLeads' : 'addrEnded', { date: dayDate(until) });
  return (
    <TabCard title={text('addrTitle')} text={text('addrCaption')}>
      <div role="status" className="contents">
        {note === 'done' && (
          <Callout tone="success" title={text('addrDone')}>
            {leads}
          </Callout>
        )}
        {note === 'stale' && (
          <Callout tone="warning" title={text('addrStaleTitle')}>
            {text('addrStaleText')}
          </Callout>
        )}
      </div>
      {changing ? (
        <ChangeForm
          clinic={clinic}
          now={{ ...now, address }}
          onChanged={(next) => {
            queryClient.setQueryData(addressKey(clinic.id), next);
            setChanging(false);
            setNote('done');
          }}
          onStale={() => {
            void read.refetch().then(() => {
              setChanging(false);
              setNote('stale');
            });
          }}
          onBack={() => {
            setChanging(false);
          }}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Whole label={text('addrNow')} value={`${address}${publicSiteSuffix(site)}`} strong />
            <Button
              onClick={() => {
                setNote(null);
                setChanging(true);
              }}
            >
              {text('addrChange')}
            </Button>
          </div>
          {note === null && leads !== null && (
            <p className="m-0 text-caption leading-body text-text-muted">{leads}</p>
          )}
        </>
      )}
    </TabCard>
  );
}
