// A member who lost their authenticator and whose account is in several clinics (A-01b criterion 3,
// ADR-0069): no owner may reset it, so the super admin does, by the phone the person signs in with
// and a reason. POST /platform/clinics/:id/members/reset-mfa ends their sessions everywhere and asks
// them to enrol again. The page never lists the clinic's members, and the phone is kept nowhere.
// 400 on `body.phone` under the field; nobody of this clinic with that phone (404), a member the
// clinic deactivated and one with nothing to reset (409) say what to do; a lost answer keeps the
// input: doing it twice is harmless.
import type { CommonKey } from '@shifa/i18n';
import {
  Button,
  Callout,
  Card,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  Input,
} from '@shifa/ui';
import { useRef, useState } from 'react';
import { errorFacts } from '../client.ts';
import { useShell } from '../providers.tsx';
import { useText } from '../text.ts';
import { type HelpReason, PHONE_MAX } from './data.ts';
import { HelpReasonChoice } from './help-reason.tsx';
import { phoneRefused } from './phone.ts';

type Problem = 'phone' | 'missing' | 'nobody' | 'left' | 'none' | 'network' | 'server';

const FIELD: Partial<Record<Problem, CommonKey>> = {
  phone: 'phoneInvalid',
  missing: 'memberHelpPhoneMissing',
  nobody: 'memberHelpNobody',
};
const NOTE: Partial<
  Record<Problem, { tone: 'warning' | 'danger'; title: CommonKey; text: CommonKey }>
> = {
  left: { tone: 'warning', title: 'memberHelpLeftTitle', text: 'memberHelpLeftText' },
  none: { tone: 'warning', title: 'memberHelpNoneTitle', text: 'memberHelpNoneText' },
  network: { tone: 'danger', title: 'unreachableTitle', text: 'memberHelpUnknownText' },
  server: { tone: 'danger', title: 'actionFailedTitle', text: 'serverErrorText' },
};

function problemOf(error: unknown, status: number): Problem {
  if (phoneRefused(error, 'body.phone')) return 'phone';
  if (status === 404) return 'nobody';
  const { code } = errorFacts(error);
  if (code === 'member_deactivated') return 'left';
  return code === 'mfa_not_enrolled' ? 'none' : 'server';
}

function MemberHelpDialog({
  clinicId,
  onDone,
  onClose,
}: {
  clinicId: string;
  onDone: () => void;
  onClose: () => void;
}) {
  const text = useText();
  const { shell } = useShell();
  const [phone, setPhone] = useState('');
  const [reason, setReason] = useState<HelpReason | null>(null);
  const [noReason, setNoReason] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const underField = problem === null ? undefined : FIELD[problem];
  const note = problem === null ? undefined : NOTE[problem];

  async function send() {
    if (inFlight.current) return;
    if (phone.trim() === '' || reason === null) {
      setProblem(phone.trim() === '' ? 'missing' : null);
      setNoReason(reason === null);
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setProblem(null);
    try {
      const { error, response } = await shell.api.POST('/platform/clinics/{id}/members/reset-mfa', {
        params: { path: { id: clinicId } },
        body: { phone: phone.trim(), reason },
      });
      if (response.ok) onDone();
      else setProblem(problemOf(error, response.status));
    } catch {
      setProblem('network');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent title={text('memberHelpDialogTitle')} closeLabel={text('close')}>
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          <p className="m-0 text-body leading-body">{text('memberHelpDialogText')}</p>
          <Input
            label={text('memberHelpPhone')}
            maxLength={PHONE_MAX}
            type="tel"
            dir="ltr"
            hint={text('memberHelpPhoneHint')}
            value={phone}
            onValueChange={(v) => {
              setPhone(v);
              setProblem(null);
            }}
            error={underField === undefined ? undefined : text(underField)}
          />
          <HelpReasonChoice
            value={reason}
            missing={noReason && reason === null}
            onChange={setReason}
          />
          {note && (
            <Callout
              tone={note.tone}
              {...(problem === 'network' ? { icon: 'wifi-slash' as const } : {})}
              title={text(note.title)}
            >
              {text(note.text)}
            </Callout>
          )}
          <DialogActions>
            <DialogClose>{text('back')}</DialogClose>
            <Button type="submit" variant="primary" loading={busy}>
              {text('ownerResetMfaAction')}
            </Button>
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function MemberHelpCard({ clinicId }: { clinicId: string }) {
  const text = useText();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <div data-testid="member-help" className="contents">
      <Card className="gap-4 p-(--shifa-card-padding)">
        <h2 className="m-0 text-heading-sm leading-heading font-semibold">
          {text('memberHelpTitle')}
        </h2>
        <p className="m-0 text-data leading-body text-text-muted">{text('memberHelpText')}</p>
        {done && (
          <Callout tone="success" title={text('ownerResetMfaDone')}>
            {text('memberHelpDoneText')}
          </Callout>
        )}
        <div>
          <Button
            variant="secondary"
            startIcon="phone"
            onClick={() => {
              setDone(false);
              setOpen(true);
            }}
          >
            {text('memberHelpOpen')}
          </Button>
        </div>
        {open && (
          <MemberHelpDialog
            clinicId={clinicId}
            onDone={() => {
              setOpen(false);
              setDone(true);
            }}
            onClose={() => {
              setOpen(false);
            }}
          />
        )}
      </Card>
    </div>
  );
}
