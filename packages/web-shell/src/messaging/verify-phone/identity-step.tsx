// Whose account it is, from the identity paper (slice A-11b-06; `A11bIdentity`, drawn on «توثيق رقم
// المريض»; spec A-11b criteria 12, 17, 65): the names and the year as the paper writes them, answered
// only by «agrees» or not. Neither the phone nor the account is ever shown here, and what is typed
// lives in this step's state only.
import type { Schemas } from '@shifa/api-client-ts';
import { Button, Callout, Card, Checkbox, Input } from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import { useClinicAppText } from '../../patient-app/text.ts';
import { useWrite } from '../../patient-app/use-write.ts';
import { useShell } from '../../providers.tsx';

type Paper = Omit<Schemas['ConfirmIdentity'], 'commandId'>;
type Said =
  | { kind: 'match' }
  | { kind: 'noMatch'; left: number }
  | { kind: 'stopped' }
  | { kind: 'expired' }
  | { kind: keyof typeof PROBLEM };

const PROBLEM = { lost: 'lost', refused: 'refused', invalid: 'identityInvalid' } as const;
/** As the contract's `NamePart`. */
const NAME_MAX = 40;

const YEAR = { min: 1900, max: 2100 } as const;
const yearOf = (typed: string): number | null => {
  const year = /^\d{4}$/.test(typed) ? Number(typed) : 0;
  return year >= YEAR.min && year <= YEAR.max ? year : null;
};

function useConfirmIdentity(claimId: string) {
  const { shell } = useShell();
  const { busy, send } = useWrite();
  async function confirm(paper: Paper): Promise<Said> {
    const result = await send('confirm', paper, (commandId) =>
      shell.api.POST('/patients/identity-claims/{id}/confirm', {
        params: { path: { id: claimId } },
        body: { commandId, ...paper },
      }),
    );
    if (result.kind === 'ok') return { kind: 'match' };
    if (result.kind === 'noAnswer') return { kind: 'lost' };
    if (result.code === 'no_match')
      return { kind: 'noMatch', left: result.error.attemptsLeft ?? 0 };
    if (result.code === 'claim_stopped') return { kind: 'stopped' };
    if (result.code === 'code_expired' || result.code === 'code_unknown')
      return { kind: 'expired' };
    return { kind: result.code === 'validation_failed' ? 'invalid' : 'refused' };
  }
  return { busy: busy !== null, confirm };
}

const Over = ({
  children,
  onAgain,
  label,
}: {
  children: ReactNode;
  onAgain: () => void;
  label: string;
}) => (
  <Card className="gap-4 p-(--shifa-card-padding)">
    {children}
    <Button variant="secondary" className="self-start" onClick={onAgain}>
      {label}
    </Button>
  </Card>
);

export function IdentityStep({
  claimId,
  online,
  onAgain,
}: {
  claimId: string;
  online: boolean;
  /** Back to the code: another patient, or a new code of this one. */
  onAgain: () => void;
}) {
  const text = useClinicAppText();
  const { busy, confirm } = useConfirmIdentity(claimId);
  const [given, setGiven] = useState('');
  const [father, setFather] = useState('');
  const [family, setFamily] = useState('');
  const [year, setYear] = useState('');
  const [seen, setSeen] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [said, setSaid] = useState<Said | null>(null);

  const birthYear = yearOf(year.trim());
  const missing = given.trim() === '' || family.trim() === '';
  const edit = (set: (value: string) => void) => (value: string) => {
    setSaid(null);
    set(value);
  };
  const required = (value: string) =>
    pressed && value.trim() === '' ? text('identityRequired') : undefined;

  const submit = async () => {
    setPressed(true);
    if (missing || birthYear === null || !seen || busy || !online) return;
    const word = father.trim();
    setSaid(
      await confirm({
        given: given.trim(),
        father: word === '' ? null : word,
        family: family.trim(),
        birthYear,
        idSeen: true,
      }),
    );
  };

  if (said?.kind === 'match')
    return (
      <Over onAgain={onAgain} label={text('identityNext')}>
        <Callout tone="success" icon="check-circle" title={text('identityMatchTitle')}>
          {text('identityMatchText')}
        </Callout>
      </Over>
    );
  if (said?.kind === 'stopped' || (said?.kind === 'noMatch' && said.left === 0))
    return (
      <Over onAgain={onAgain} label={text('identityNewCode')}>
        <Callout tone="warning" title={text('identityStopTitle')}>
          {text('identityStopText')}
        </Callout>
      </Over>
    );
  if (said?.kind === 'expired')
    return (
      <Over onAgain={onAgain} label={text('identityNewCode')}>
        <Callout tone="warning" icon="clock" title={text('identityExpiredTitle')}>
          {text('identityExpiredText')}
        </Callout>
      </Over>
    );
  return (
    <Card className="gap-4 p-(--shifa-card-padding)">
      <div className="flex flex-col gap-1">
        <h2 className="m-0 text-heading-sm leading-heading font-semibold">
          {text('identityTitle')}
        </h2>
        <p className="m-0 text-caption leading-body text-text-muted">{text('identityText')}</p>
      </div>
      {said?.kind === 'noMatch' && (
        <Callout tone="warning">{text('identityNoMatch', { count: said.left })}</Callout>
      )}
      {said !== null && said.kind in PROBLEM && (
        <Callout tone="danger">{text(PROBLEM[said.kind as keyof typeof PROBLEM])}</Callout>
      )}
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <Input
          label={text('identityGiven')}
          value={given}
          maxLength={NAME_MAX}
          error={required(given)}
          onValueChange={edit(setGiven)}
        />
        <Input
          label={text('identityFather')}
          hint={text('identityFatherHint')}
          value={father}
          maxLength={NAME_MAX}
          onValueChange={edit(setFather)}
        />
        <Input
          label={text('identityFamily')}
          value={family}
          maxLength={NAME_MAX}
          error={required(family)}
          onValueChange={edit(setFamily)}
        />
        <Input
          label={text('identityYear')}
          value={year}
          dir="ltr"
          inputMode="numeric"
          maxLength={4}
          error={pressed && birthYear === null ? text('identityYearWrong') : undefined}
          onValueChange={edit(setYear)}
        />
        <Checkbox checked={seen} onCheckedChange={setSeen}>
          {text('identitySeen')}
        </Checkbox>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="primary" loading={busy} disabled={!seen || !online}>
            {text('identitySend')}
          </Button>
          <Button variant="ghost" disabled={busy} onClick={onAgain}>
            {text('identityBack')}
          </Button>
        </div>
      </form>
      <p className="m-0 text-caption leading-body text-text-muted">{text('identityNote')}</p>
    </Card>
  );
}
