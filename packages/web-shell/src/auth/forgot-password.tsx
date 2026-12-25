// «نسيت كلمة المرور» at `/forgot-password` on clinic web (slice A-09-05; drawing `A09Forgot`, approved
// 2026-12-24; spec A-09 criteria 24–27, 45, 57): the phone, the proof by WhatsApp, then a new password
// or, for an owner, a super admin or a number without an account, one same page of other ways. No
// answer before the proof says whether the number has an account. Every session ends on the save and
// none starts. The number, the code and the passwords live in this page's state alone.
import { normalisePhone } from '@shifa/contracts';
import type { MessagingKey } from '@shifa/i18n';
import { Button, Callout, Icon, Input, PasswordInput } from '@shifa/ui';
import { useNavigate } from '@tanstack/react-router';
import { type SyntheticEvent, useRef, useState } from 'react';
import { errorFacts } from '../client.ts';
import { Points } from '../messaging/parts.tsx';
import { ProofPanel, useProof } from '../messaging/proof.tsx';
import { isolated, type MessagingText, useMessagingText } from '../messaging/text.ts';
import { nationalPhone } from '../patients/format.ts';
import { useShell } from '../providers.tsx';
import { AuthLayout } from './auth-layout.tsx';

/** Synthetic examples, each kept left to right in the Arabic line. */
const EXAMPLES = { local: isolated('0930012345'), international: isolated('+905300012345') };
/** The shortest number a person may have typed whole. */
const DIGITS_MIN = 9;
/** The server's rules (A-01a criterion 8); the server still decides. */
const PASSWORD_MIN = 10;
const PASSWORD_MAX = 128;

const PASSWORD_FAULT: Readonly<Record<string, MessagingKey>> = {
  password_too_short: 'forgotErrShort',
  password_common: 'forgotErrCommon',
  password_contains_phone: 'forgotErrPhone',
};

type Step = { at: 'phone' } | { at: 'password'; id: string } | { at: 'no-way' } | { at: 'done' };

/** Arabic-Indic and Persian digits are typed too; the last four bits are the digit in both. */
const digitsOf = (value: string) =>
  value.replace(/[٠-٩۰-۹]/g, (d) => String(d.charCodeAt(0) & 0xf)).replace(/\D/g, '');

/** The number as it is read, `0940 001 789`; as typed when it is not a whole one. */
function readable(typed: string): string {
  const phone = normalisePhone(typed);
  return phone.ok ? nationalPhone(phone.e164) : typed;
}

function Head({ title, children }: { title: string; children?: string }) {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="m-0 text-heading-md leading-heading font-semibold">{title}</h1>
      {children !== undefined && (
        <p className="m-0 text-body leading-body text-text-muted">{children}</p>
      )}
    </div>
  );
}

export function ForgotPasswordPage() {
  const text = useMessagingText();
  const { shell } = useShell();
  const navigate = useNavigate();
  const [phone, setPhone] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [step, setStep] = useState<Step>({ at: 'phone' });
  const typed = phone.trim();
  const { view, begin, reset, expire } = useProof({
    start: () => shell.api.POST('/auth/password-reset', { body: { phone: typed } }),
    read: (id) => shell.api.GET('/auth/password-reset/{id}', { params: { path: { id } } }),
    onVerified: (id, answer) => {
      setStep(answer.result === 'can_set' ? { at: 'password', id } : { at: 'no-way' });
    },
  });
  // A number the server cannot read is a field to correct, not a step.
  const unread = view.kind === 'refused' && view.code === 'validation_failed';
  const proving = step.at === 'phone' && view.kind !== 'idle' && !unread;

  const toSignIn = () => void navigate({ to: '/sign-in' });
  const back = (label: MessagingKey, go: () => void) => (
    <div>
      <Button variant="ghost" startIcon="arrow-back" onClick={go}>
        {text(label)}
      </Button>
    </div>
  );

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (digitsOf(typed).length < DIGITS_MIN) {
      setInvalid(true);
      return;
    }
    void begin();
  }

  if (step.at === 'done') {
    return (
      <AuthLayout>
        <Head title={text('forgotDoneTitle')}>{text('forgotDoneText')}</Head>
        <Button variant="primary" size="lg" onClick={toSignIn}>
          {text('forgotSignIn')}
        </Button>
      </AuthLayout>
    );
  }
  if (step.at === 'no-way') {
    return (
      <AuthLayout>
        <Head title={text('forgotNoWayTitle')}>{text('forgotNoWayText')}</Head>
        <Points items={[text('forgotNoWayMember'), text('forgotNoWayOwner')]} />
        {back('forgotBack', toSignIn)}
      </AuthLayout>
    );
  }
  if (step.at === 'password') {
    return (
      <AuthLayout>
        <NewPassword
          id={step.id}
          phone={typed}
          onDone={() => {
            reset();
            setPhone('');
            setStep({ at: 'done' });
          }}
          onExpired={() => {
            expire();
            setStep({ at: 'phone' });
          }}
        />
      </AuthLayout>
    );
  }
  if (proving) {
    return (
      <AuthLayout wide>
        <Head title={text('forgotProveTitle')}>
          {`${text('proofPhone')} ${isolated(readable(typed))}`}
        </Head>
        <ProofPanel
          view={view}
          phone={readable(typed)}
          words={{
            hidden: text('forgotHidden'),
            other: text('forgotOther'),
            many: (time) =>
              time === null ? text('forgotManyNoTime') : text('forgotMany', { time }),
            down: text('forgotDown'),
          }}
          onAgain={() => void begin()}
        />
        {back('forgotChange', reset)}
      </AuthLayout>
    );
  }
  return (
    <AuthLayout>
      <Head title={text('forgotTitle')}>{text('forgotText')}</Head>
      <form noValidate onSubmit={submit} className="flex flex-col gap-5">
        <Input
          label={text('forgotPhone')}
          type="tel"
          dir="ltr"
          startIcon="phone"
          maxLength={32}
          value={phone}
          onValueChange={(value) => {
            setPhone(value);
            setInvalid(false);
            if (unread) reset();
          }}
          hint={text('forgotPhoneHint', EXAMPLES)}
          error={invalid || unread ? text('forgotPhoneInvalid') : undefined}
        />
        <Button variant="primary" size="lg" type="submit">
          {text('forgotContinue')}
        </Button>
      </form>
      <Callout tone="info" title={text('forgotOwnerTitle')}>
        {text('forgotOwnerText')}
      </Callout>
      {back('forgotBack', toSignIn)}
    </AuthLayout>
  );
}

/** What the page can tell before the server does; the common words are the server's to know. */
function faultOf(text: MessagingText, password: string, phone: string): string | undefined {
  if (password.length > PASSWORD_MAX) return text('forgotErrLong', { max: PASSWORD_MAX });
  return holdsPhone(password, phone) ? text('forgotErrPhone') : undefined;
}

function holdsPhone(password: string, phone: string): boolean {
  const national = digitsOf(phone).slice(-DIGITS_MIN);
  return national.length === DIGITS_MIN && digitsOf(password).includes(national);
}

function NewPassword({
  id,
  phone,
  onDone,
  onExpired,
}: {
  id: string;
  phone: string;
  onDone: () => void;
  onExpired: () => void;
}) {
  const text = useMessagingText();
  const { shell } = useShell();
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [refused, setRefused] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  const long = password.length >= PASSWORD_MIN;
  const own = password !== '' && !holdsPhone(password, phone);
  const mismatch = repeat !== '' && repeat !== password;
  const rule = refused === null ? undefined : PASSWORD_FAULT[refused];
  const ready = long && own && password.length <= PASSWORD_MAX && repeat === password;

  async function save(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setRefused(null);
    try {
      const { error, response } = await shell.api.POST('/auth/password-reset/{id}/complete', {
        params: { path: { id } },
        body: { password },
      });
      if (response.ok) {
        onDone();
        return;
      }
      const { code } = errorFacts(error);
      if (code === 'proof_expired' || code === 'not_found') onExpired();
      else setRefused(code);
    } catch {
      setRefused('network');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  const rules = [
    { key: 'length', met: long, label: text('forgotRuleLength', { min: PASSWORD_MIN }) },
    { key: 'phone', met: own, label: text('forgotRulePhone') },
    { key: 'common', met: false, label: text('forgotRuleCommon') },
  ];
  return (
    <>
      <Head title={text('forgotNewTitle')} />
      <Callout tone="success" title={text('forgotProvenTitle')}>
        {text('forgotProvenText')}
      </Callout>
      {refused !== null && rule === undefined && (
        <Callout
          tone="danger"
          icon={refused === 'network' ? 'wifi-slash' : 'warning'}
          title={text('actionFailedTitle')}
        >
          {text(refused === 'network' ? 'actionFailedNetwork' : 'actionFailedServer')}
        </Callout>
      )}
      <form noValidate onSubmit={(e) => void save(e)} className="flex flex-col gap-5">
        <PasswordInput
          label={text('forgotNew')}
          autoComplete="new-password"
          value={password}
          onValueChange={(value) => {
            setPassword(value);
            setRefused(null);
          }}
          error={
            rule === undefined ? faultOf(text, password, phone) : text(rule, { min: PASSWORD_MIN })
          }
        />
        <ul className="m-0 flex list-none flex-col gap-1 p-0" aria-live="polite">
          {rules.map((r) => (
            <li
              key={r.key}
              data-rule={r.key}
              data-met={String(r.met)}
              className={
                r.met
                  ? 'flex items-center gap-2 text-data leading-body text-status-success-fg'
                  : 'flex items-center gap-2 text-data leading-body text-text-muted'
              }
            >
              <Icon name={r.met ? 'check' : 'minus'} />
              {r.label}
            </li>
          ))}
        </ul>
        <PasswordInput
          label={text('forgotRepeat')}
          autoComplete="new-password"
          value={repeat}
          onValueChange={setRepeat}
          error={mismatch ? text('forgotErrMatch') : undefined}
        />
        <Button variant="primary" size="lg" type="submit" disabled={!ready} loading={busy}>
          {text('forgotSave')}
        </Button>
      </form>
    </>
  );
}
