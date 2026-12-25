// A clinic's invitation in the chooser (slice A-09-05; drawing `A09Chooser`, approved 2026-12-24; spec
// A-09 criterion 30; OD-91): a verified phone accepts or declines it here; another person verifies
// their phone first, or opens the link the clinic sent. An expired one says to ask for a new one.
import type { Schemas } from '@shifa/api-client-ts';
import { Button, Callout } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { clinicsKey, profileKey, useProfile } from '../account/data.ts';
import { clockTime, dayDate } from '../auth/dates.ts';
import { useCommand } from '../messaging/data.ts';
import { refusalText } from '../messaging/parts.tsx';
import { useMessagingText } from '../messaging/text.ts';
import { VerifyDialog } from '../messaging/verify-dialog.tsx';
import { useShell } from '../providers.tsx';
import { useText } from '../text.ts';
import { ROLE_TEXT } from './chooser-text.ts';

export type MyInvitation = Schemas['MyInvitation'];
type MyClinics = Schemas['MyClinics'];

type Told =
  | { kind: 'accepted' | 'declined'; clinic: string }
  | { kind: 'verified' }
  | { kind: 'gone' }
  | { kind: 'failed'; code: string };

export function Invitations({
  userId,
  invitations,
  onAnswered,
  reread,
}: {
  userId: string;
  invitations: readonly MyInvitation[];
  /** The person's clinics and invitations as they are now. */
  onAnswered: (now: MyClinics) => void;
  reread: () => void;
}) {
  const text = useText();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const command = useCommand();
  const { data: profile } = useProfile(userId);
  const [answering, setAnswering] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [told, setTold] = useState<Told | null>(null);

  async function answer(invitation: MyInvitation, accept: boolean) {
    setTold(null);
    setAnswering(invitation.id);
    const params = { params: { path: { id: invitation.id } } };
    const outcome = await command.send(
      () =>
        accept
          ? shell.api.POST('/me/invitations/{id}/accept', params)
          : shell.api.POST('/me/invitations/{id}/decline', params),
      `${invitation.id}:${String(accept)}`,
    );
    setAnswering(null);
    if (outcome.kind === 'ok') {
      onAnswered(outcome.data);
      // The frame's name of the active clinic is another read of the same list.
      void queryClient.invalidateQueries({ queryKey: clinicsKey(userId) });
      setTold({ kind: accept ? 'accepted' : 'declined', clinic: invitation.clinicName });
      return;
    }
    if (outcome.code === 'busy') return;
    const changed = ['not_found', 'phone_unverified', 'invitation_expired'].includes(outcome.code);
    setTold(changed ? { kind: 'gone' } : { kind: 'failed', code: outcome.code });
    if (changed) reread();
  }

  if (invitations.length === 0 && told === null) return null;
  return (
    <>
      {told !== null && <ToldCallout told={told} />}
      {invitations.some((i) => !i.expired) && (
        <p className="m-0 mt-2 text-caption leading-body font-medium text-text-muted">
          {text('chooserInvitesTitle')}
        </p>
      )}
      {invitations.map((i) => (
        <InvitationCard
          key={i.id}
          invitation={i}
          busy={answering === i.id}
          blocked={command.busy}
          canVerify={profile !== undefined && profile !== null}
          onAnswer={(accept) => void answer(i, accept)}
          onVerify={() => {
            setTold(null);
            setVerifying(true);
          }}
        />
      ))}
      {verifying && profile && (
        <VerifyDialog
          phoneE164={profile.phoneE164}
          onClose={() => {
            setVerifying(false);
          }}
          onVerified={() => {
            setVerifying(false);
            setTold({ kind: 'verified' });
            void queryClient.invalidateQueries({ queryKey: profileKey(userId), exact: true });
            reread();
          }}
        />
      )}
    </>
  );
}

function ToldCallout({ told }: { told: Told }) {
  const text = useMessagingText();
  switch (told.kind) {
    case 'accepted':
      return (
        <Callout tone="success" title={text('inviteAcceptedTitle', { clinic: told.clinic })}>
          {text('inviteAcceptedText')}
        </Callout>
      );
    case 'declined':
      return (
        <Callout tone="info" title={text('inviteDeclinedTitle', { clinic: told.clinic })}>
          {text('inviteDeclinedText')}
        </Callout>
      );
    case 'verified':
      return (
        <Callout tone="success" title={text('verifyDoneTitle')}>
          {text('verifyDoneChooser')}
        </Callout>
      );
    case 'gone':
      return <Callout tone="warning">{text('inviteGone')}</Callout>;
    case 'failed':
      return (
        <Callout
          tone="danger"
          icon={told.code === 'network' ? 'wifi-slash' : 'warning'}
          title={text('inviteFailedTitle')}
        >
          {refusalText(text, told.code)}
        </Callout>
      );
  }
}

function InvitationCard({
  invitation,
  busy,
  blocked,
  canVerify,
  onAnswer,
  onVerify,
}: {
  invitation: MyInvitation;
  /** This one is being answered. */
  busy: boolean;
  blocked: boolean;
  canVerify: boolean;
  onAnswer: (accept: boolean) => void;
  onVerify: () => void;
}) {
  const common = useText();
  const text = useMessagingText();
  const [declining, setDeclining] = useState(false);
  const expires = Date.parse(invitation.expiresAt);
  const roles = invitation.roles.map((r) => {
    const role = common(ROLE_TEXT[r.role]);
    return r.branchName === null ? role : `${role} · ${r.branchName}`;
  });
  return (
    <div
      data-testid="invitation"
      data-invitation={invitation.id}
      className="flex flex-col gap-2 rounded-(--shifa-card-radius) border border-dashed border-border-strong p-(--shifa-card-padding)"
    >
      <span className="text-body leading-body font-medium">
        {common('chooserInviteFrom', { clinic: invitation.clinicName })}
      </span>
      <span className="text-data leading-body text-text-muted">
        {[
          ...roles,
          text(invitation.expired ? 'inviteExpiredAt' : 'inviteExpires', {
            date: dayDate(expires),
            time: clockTime(expires),
          }),
        ].join(' · ')}
      </span>
      {invitation.expired ? (
        <Callout tone="warning" icon="clock" title={text('inviteExpiredTitle')}>
          {text('inviteExpiredText')}
        </Callout>
      ) : !invitation.canAnswer ? (
        <>
          <span className="text-data leading-body">{text('inviteVerify')}</span>
          <div>
            <Button variant="secondary" startIcon="phone" disabled={!canVerify} onClick={onVerify}>
              {text('verifyOpen')}
            </Button>
          </div>
        </>
      ) : declining ? (
        <>
          <span className="text-data leading-body">
            <strong className="font-semibold">{text('inviteDeclineAsk')}</strong>{' '}
            {text('inviteDeclineText')}
          </span>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="danger"
              loading={busy}
              disabled={blocked && !busy}
              onClick={() => {
                onAnswer(false);
              }}
            >
              {text('inviteDeclineConfirm')}
            </Button>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setDeclining(false);
              }}
            >
              {text('back')}
            </Button>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap gap-3">
          <Button
            variant="primary"
            startIcon="check"
            loading={busy}
            disabled={blocked && !busy}
            onClick={() => {
              onAnswer(true);
            }}
          >
            {text('inviteAccept')}
          </Button>
          <Button
            variant="secondary"
            disabled={blocked}
            onClick={() => {
              setDeclining(true);
            }}
          >
            {text('inviteDecline')}
          </Button>
        </div>
      )}
    </div>
  );
}
