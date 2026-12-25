// «توثيق رقم المريض» at `/patients/verify-phone` (slice A-09-06; drawing `A09VerifyPhone`, approved
// 2026-12-24; spec A-09 criteria 28, 44): the code the patient's app shows, read or typed, the charts
// on that phone, and the member's word that its holder is there. It proves the phone and links no
// chart. The code, the phone and the charts live in this page's state only, never in the address.
import type { Schemas } from '@shifa/api-client-ts';
import { Badge, Button, Callout, Card, Checkbox, Input } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { AppFrame } from '../../account/app-frame.tsx';
import { useSignedIn } from '../../account/data.ts';
import { buttonLinkClass } from '../../admin/button-link.tsx';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { joined } from '../../appointments/text.ts';
import { clockTime } from '../../auth/dates.ts';
import { PageDenied, PageHead } from '../../clinical/printing/page-parts.tsx';
import { isSupport } from '../../guard.ts';
import { holds } from '../../patients/data.ts';
import { type FormTarget, PatientFormHost } from '../../patients/form/host.tsx';
import { nationalPhone } from '../../patients/format.ts';
import { sexAge, usePatientText } from '../../patients/text.ts';
import { useShell } from '../../providers.tsx';
import { useCommand } from '../data.ts';
import { Column, RefusalCallout } from '../parts.tsx';
import { historyKey } from '../reception-data.ts';
import { isolated, useMessagingText } from '../text.ts';
import { CodeCamera } from './code-camera.tsx';
import { IdentityStep } from './identity-step.tsx';

type Claim = Schemas['PhoneClaim'];

type Step =
  | { kind: 'code' }
  | { kind: 'found'; claim: Claim; code: string }
  | { kind: 'over'; why: 'expired' | 'used' }
  | { kind: 'done'; phone: string; at: string };

const CODE_LENGTH = 6;

export function VerifyPhonePage() {
  const text = useMessagingText();
  const session = useSignedIn();
  const support = isSupport(session);
  const may = !support && session?.permissions.includes('patients.phone.verify') === true;
  return (
    <AppFrame current="patients" title="" description="">
      <PageHead
        from={
          <Link key="patients" to="/patients">
            {text('verifyCrumb')}
          </Link>
        }
        title={text('verifyPageTitle')}
        text={text('verifyPageText')}
      />
      <Column>
        {may ? (
          <Desk tenantId={session.tenantId ?? ''} />
        ) : (
          <PageDenied
            title={text('verifyDeniedTitle')}
            text={text(support ? 'verifySupportText' : 'verifyDeniedText')}
          />
        )}
      </Column>
    </AppFrame>
  );
}

const Box = ({ children }: { children: ReactNode }) => (
  <Card className="gap-4 p-(--shifa-card-padding)">{children}</Card>
);

const Title = ({ children }: { children: ReactNode }) => (
  <h2 className="m-0 text-heading-sm leading-heading font-semibold">{children}</h2>
);

function Desk({ tenantId }: { tenantId: string }) {
  const text = useMessagingText();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const online = useOnline();
  const { busy, send } = useCommand();
  const [step, setStep] = useState<Step>({ kind: 'code' });
  const [refused, setRefused] = useState<string | null>(null);

  const start = () => {
    setRefused(null);
    setStep({ kind: 'code' });
  };
  /** Over for this code, or a word over the step it happened in. */
  const failed = (code: string) => {
    if (code === 'busy') return;
    if (code === 'code_expired' || code === 'claim_used') {
      setRefused(null);
      setStep({ kind: 'over', why: code === 'claim_used' ? 'used' : 'expired' });
    } else setRefused(code);
  };

  const find = async (code: string) => {
    const outcome = await send(
      () => shell.api.POST('/patients/phone-claims/find', { body: { code } }),
      'find',
    );
    if (outcome.kind === 'refused') {
      failed(outcome.code);
      return;
    }
    setRefused(null);
    setStep({ kind: 'found', claim: outcome.data, code });
  };

  const confirm = async (claim: Claim, phone: string) => {
    const outcome = await send(
      (commandId) =>
        shell.api.POST('/patients/phone-claims/{id}/confirm', {
          params: { path: { id: claim.claimId } },
          body: { commandId, personPresent: true },
        }),
      `confirm ${claim.claimId}`,
    );
    if (outcome.kind === 'refused') {
      failed(outcome.code);
      return;
    }
    setRefused(null);
    setStep({ kind: 'done', phone, at: outcome.data.verifiedAt });
    void queryClient.invalidateQueries({ queryKey: historyKey(tenantId) });
  };

  const again = (label: 'verifyAgain' | 'verifyNext') => (
    <Button variant="secondary" className="self-start" onClick={start}>
      {text(label)}
    </Button>
  );

  return (
    <>
      {!online && (
        <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
          {text('verifyOffline')}
        </Callout>
      )}
      {step.kind === 'code' && (
        <CodeStep
          refused={refused}
          busy={busy}
          online={online}
          onTyped={() => {
            setRefused(null);
          }}
          onFind={(code) => void find(code)}
        />
      )}
      {step.kind === 'found' && step.claim.phone === null && (
        // The app asks whose account it is: the answer is on the identity paper (A-11b-06).
        <IdentityStep
          key={step.claim.claimId}
          claimId={step.claim.claimId}
          online={online}
          onAgain={start}
        />
      )}
      {step.kind === 'found' && step.claim.phone !== null && (
        <>
          <RefusalCallout code={refused} />
          <Found
            // Read again after a new chart: the member confirms what is shown now.
            key={step.claim.charts.map((c) => c.patientId).join()}
            claim={step.claim}
            phone={step.claim.phone}
            busy={busy}
            online={online}
            onBack={start}
            onConfirm={(phone) => void confirm(step.claim, phone)}
            onRegistered={() => void find(step.code)}
          />
        </>
      )}
      {step.kind === 'over' && (
        <Box>
          {step.why === 'used' ? (
            <Callout tone="warning" title={text('verifyUsedTitle')}>
              {text('verifyUsedText')}
            </Callout>
          ) : (
            <Callout tone="warning" icon="clock" title={text('verifyExpiredTitle')}>
              {text('verifyExpiredText')}
            </Callout>
          )}
          {again('verifyAgain')}
        </Box>
      )}
      {step.kind === 'done' && (
        <Box>
          <Callout
            tone="success"
            icon="check-circle"
            title={text('verifyPhoneDone', { phone: isolated(nationalPhone(step.phone)) })}
          >
            {text('verifyPhoneDoneText', { time: clockTime(Date.parse(step.at)) })}
          </Callout>
          {again('verifyNext')}
        </Box>
      )}
    </>
  );
}

function CodeStep({
  refused,
  busy,
  online,
  onTyped,
  onFind,
}: {
  refused: string | null;
  busy: boolean;
  online: boolean;
  onTyped: () => void;
  onFind: (code: string) => void;
}) {
  const text = useMessagingText();
  const [code, setCode] = useState('');
  const ready = code.replaceAll(/[\s-]/g, '').length >= CODE_LENGTH && online;
  const wrong = refused === 'code_unknown' || refused === 'validation_failed';
  const many = refused === 'rate_limited';
  return (
    <>
      {many ? (
        <Callout tone="warning" icon="clock">
          {text('verifyTooMany')}
        </Callout>
      ) : (
        <RefusalCallout code={wrong ? null : refused} />
      )}
      <Box>
        <Title>{text('verifyCodeTitle')}</Title>
        <div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-2">
          <CodeCamera
            onCode={(read) => {
              setCode(read);
              if (online) onFind(read);
            }}
          />
          {/* A reader types the code and presses Enter. */}
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (ready && !busy) onFind(code.trim());
            }}
          >
            <Input
              label={text('verifyCode')}
              hint={text('verifyCodeHint')}
              error={wrong ? text('verifyWrong') : undefined}
              value={code}
              dir="ltr"
              maxLength={32}
              autoCapitalize="characters"
              spellCheck={false}
              // biome-ignore lint/a11y/noAutofocus: the page is this one field, and a reader types into it
              autoFocus
              onValueChange={(value) => {
                setCode(value);
                if (refused !== null) onTyped();
              }}
            />
            <Button type="submit" variant="primary" loading={busy} disabled={!ready}>
              {text('verifyCheck')}
            </Button>
          </form>
        </div>
        <p className="m-0 text-caption leading-body text-text-muted">{text('verifyHow')}</p>
      </Box>
    </>
  );
}

function Found({
  claim,
  phone,
  busy,
  online,
  onBack,
  onConfirm,
  onRegistered,
}: {
  claim: Claim;
  phone: string;
  busy: boolean;
  online: boolean;
  onBack: () => void;
  onConfirm: (phone: string) => void;
  onRegistered: () => void;
}) {
  const text = useMessagingText();
  const patients = usePatientText();
  const session = useSignedIn();
  const [present, setPresent] = useState(false);
  const [form, setForm] = useState<FormTarget | null>(null);
  const { charts } = claim;
  const none = charts.length === 0;
  const back = (
    <Button variant="secondary" onClick={onBack}>
      {text('back')}
    </Button>
  );
  return (
    <Box>
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <Title>{text('verifyPhoneIs', { phone: isolated(nationalPhone(phone)) })}</Title>
          <p className="m-0 text-caption leading-body text-text-muted">
            {text('verifyValid', { time: clockTime(Date.parse(claim.expiresAt)) })}
          </p>
        </div>
        <Badge tone="success" icon="check-circle">
          {text('verifyBadge')}
        </Badge>
      </div>
      {none ? (
        <>
          <Callout tone="info" title={text('verifyNoneTitle')}>
            {text('verifyNoneText')}
          </Callout>
          <div className="flex flex-wrap justify-end gap-2">
            {back}
            <Link to="/patients" className={buttonLinkClass('secondary')}>
              {text('verifySearch')}
            </Link>
            {holds(session, 'patients.manage') && (
              <Button
                variant="primary"
                startIcon="plus"
                disabled={!online}
                onClick={() => {
                  setForm({ kind: 'new', phone });
                }}
              >
                {text('verifyNew')}
              </Button>
            )}
          </div>
        </>
      ) : (
        <>
          <p className="m-0 text-data leading-body">
            {text('verifyCharts', { count: charts.length })}
          </p>
          <ul
            aria-label={text('verifyCharts', { count: charts.length })}
            className="m-0 flex list-none flex-col divide-y divide-border-default rounded-control border border-border-default p-0"
          >
            {charts.map((c) => (
              <li key={c.patientId} className="flex flex-col gap-1 px-4 py-3">
                <span className="text-data leading-body font-semibold">{c.name}</span>
                <span className="text-caption leading-body text-text-muted">
                  {joined(
                    patients('fileNumberShort', { number: c.fileNumber }),
                    sexAge(patients, c),
                  )}
                </span>
              </li>
            ))}
          </ul>
          <Callout tone="info" icon="user" title={text('verifySure')}>
            {text(charts.length === 1 ? 'verifySureOne' : 'verifySureMany')}
          </Callout>
          <Checkbox checked={present} onCheckedChange={setPresent}>
            {text('verifyPresent')}
          </Checkbox>
          <div className="flex flex-wrap justify-end gap-2">
            {back}
            <Button
              variant="primary"
              startIcon="check"
              loading={busy}
              disabled={!present || !online}
              onClick={() => {
                onConfirm(phone);
              }}
            >
              {text('verifyConfirm')}
            </Button>
          </div>
        </>
      )}
      {form && (
        <PatientFormHost
          target={form}
          onTarget={setForm}
          // Saved or not, the charts on the phone are read again.
          onClose={() => {
            setForm(null);
            onRegistered();
          }}
          onOpenChart={() => {
            setForm(null);
            onRegistered();
          }}
        />
      )}
    </Box>
  );
}
