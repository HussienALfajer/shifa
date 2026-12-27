// My account (slice A-01-10 checkpoint 2), as the owner approved it on 2026-11-24 ("Shifa Screens
// · Clinic web", page "A-01-10 Account batch", prototype `Account10`): «بياناتي» (name, role and
// clinic, the sign-in phone read-only with whom to ask to change it), «كلمة المرور», «التحقق
// بخطوتين» and «أجهزتي» across the page. Three columns on a desktop, one on a phone. What an
// action did is told once in the notice above the cards.
import type { CommonKey } from '@shifa/i18n';
import {
  Avatar,
  Badge,
  Button,
  Callout,
  type CalloutTone,
  Card,
  IconButton,
  Skeleton,
  SkeletonGroup,
  SkeletonText,
  WaitingList,
} from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Navigate, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { clockTime, dayDate } from '../auth/dates.ts';
import { listOf, ROLE_TEXT, type Role } from '../chooser/chooser-text.ts';
import { PhrasesCard } from '../clinical/phrases/phrases-card.tsx';
import { MyPrintCard } from '../clinical/printing/my-print-page.tsx';
import { TemplatesCard } from '../clinical/templates/templates-card.tsx';
import { isSupport } from '../guard.ts';
import { useMessagingText } from '../messaging/text.ts';
import { VerifyDialog } from '../messaging/verify-dialog.tsx';
import { nationalPhone } from '../patients/format.ts';
import { useText } from '../text.ts';
import { AccountChips } from '../verification/frame.tsx';
import { AppFrame } from './app-frame.tsx';
import { isOwner, profileKey, useActiveClinic, useProfile, useSignedIn } from './data.ts';
import { DevicesCard } from './devices-card.tsx';
import { MfaCard } from './mfa-card.tsx';
import { PasswordDialog } from './password-dialog.tsx';

export interface Note {
  tone: CalloutTone;
  title: string;
  text: string;
}

/** Tells the page what an action did; null clears it. */
export type Tell = (note: Note | null) => void;

const OWNER_ROLE: Record<Role, CommonKey> = { ...ROLE_TEXT, owner: 'setupRoleOwner' };

function MeCard({ tell }: { tell: Tell }) {
  const text = useText();
  const messaging = useMessagingText();
  const queryClient = useQueryClient();
  const session = useSignedIn();
  // «توثيق رقمي» (A-09-05; drawing `A09Account`; spec A-09 criterion 28).
  const [verifying, setVerifying] = useState(false);
  const { data: profile, isPending } = useProfile(session?.userId ?? '');
  const verifiedAt = profile?.phoneVerifiedAt ?? null;
  const clinic = useActiveClinic(session);
  const roles = listOf(
    [...new Set(session?.roles.map((r) => r.role) ?? [])].map((r) => text(OWNER_ROLE[r])),
  );
  const where = clinic ? `${roles} · ${clinic.name}` : roles;
  return (
    <Card className="gap-4 p-(--shifa-card-padding)">
      <h2 className="m-0 text-heading-sm leading-heading font-semibold">{text('accountMe')}</h2>
      {isPending || !profile ? (
        <SkeletonGroup label={text('accountMeLoading')}>
          <Skeleton shape="circle" className="size-(--shifa-size-avatar-lg)" />
          <SkeletonText lines={2} />
        </SkeletonGroup>
      ) : (
        <>
          <div className="flex items-center gap-4">
            <Avatar name={profile.name} size="lg" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="m-0 text-body font-semibold">{profile.name}</p>
              <p className="m-0 text-data leading-body text-text-muted">{where}</p>
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <p className="m-0 text-caption font-medium text-text-muted">
              {text('accountPhoneLabel')}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <bdi
                data-testid="my-phone"
                dir="ltr"
                className="text-body whitespace-nowrap tabular-nums"
              >
                {nationalPhone(profile.phoneE164)}
              </bdi>
              <Badge
                tone={verifiedAt === null ? 'neutral' : 'success'}
                icon={verifiedAt === null ? 'minus' : 'check-circle'}
              >
                {messaging(verifiedAt === null ? 'unverifiedBadge' : 'verifiedBadge')}
              </Badge>
            </div>
          </div>
          {verifiedAt === null ? (
            <>
              <p className="m-0 text-data leading-body">{messaging('verifyWhy')}</p>
              <div>
                <Button
                  variant="primary"
                  startIcon="phone"
                  onClick={() => {
                    tell(null);
                    setVerifying(true);
                  }}
                >
                  {messaging('verifyOpen')}
                </Button>
              </div>
            </>
          ) : (
            <p className="m-0 text-caption leading-body text-text-muted">
              {messaging('verifiedOn', {
                date: dayDate(Date.parse(verifiedAt)),
                time: clockTime(Date.parse(verifiedAt)),
              })}
            </p>
          )}
          {verifying && (
            <VerifyDialog
              phoneE164={profile.phoneE164}
              onClose={() => {
                setVerifying(false);
              }}
              onVerified={() => {
                setVerifying(false);
                void queryClient.invalidateQueries({
                  queryKey: profileKey(profile.userId),
                  exact: true,
                });
                tell({
                  tone: 'success',
                  title: messaging('verifyDoneTitle'),
                  text: messaging('verifyDoneText'),
                });
              }}
            />
          )}
          <p className="m-0 text-caption leading-body text-text-muted">
            {text(isOwner(session) ? 'accountChangeHintOwner' : 'accountChangeHintMember')}
          </p>
        </>
      )}
    </Card>
  );
}

function PasswordCard({ tell }: { tell: Tell }) {
  const text = useText();
  const [open, setOpen] = useState(false);
  return (
    <Card className="gap-4 p-(--shifa-card-padding)">
      <h2 className="m-0 text-heading-sm leading-heading font-semibold">{text('pwCardTitle')}</h2>
      <p className="m-0 text-data leading-body text-text-muted">{text('pwCardText')}</p>
      <div>
        <Button
          startIcon="pencil"
          onClick={() => {
            tell(null);
            setOpen(true);
          }}
        >
          {text('pwOpen')}
        </Button>
      </div>
      <PasswordDialog open={open} onOpenChange={setOpen} tell={tell} />
    </Card>
  );
}

export function AccountPage() {
  const text = useText();
  const navigate = useNavigate();
  const [note, setNote] = useState<Note | null>(null);
  // A support session reads the clinic, never an account: home instead (A-02-10).
  if (isSupport(useSignedIn())) return <Navigate to="/" replace />;
  return (
    <AppFrame current="account" title={text('accountTitle')} description={text('accountText')}>
      <AccountChips current="me" />
      {note && (
        <div className="flex items-start gap-2">
          <Callout
            data-testid="account-note"
            tone={note.tone}
            title={note.title}
            className="flex-1"
          >
            {note.text}
          </Callout>
          <IconButton
            icon="x"
            label={text('close')}
            variant="ghost"
            size="sm"
            onClick={() => {
              setNote(null);
            }}
          />
        </div>
      )}
      <div className="grid items-start gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <MeCard tell={setNote} />
        <PasswordCard tell={setNote} />
        <MfaCard tell={setNote} />
        <PhrasesCard />
        <TemplatesCard />
        <MyPrintCard />
        <DevicesCard tell={setNote} />
      </div>
      <WaitingList
        aria-label={text('aboutTitle')}
        items={[
          {
            key: 'about',
            icon: 'info',
            name: text('aboutTitle'),
            detail: text('aboutRowText'),
            href: '/about',
            onOpen: () => {
              void navigate({ to: '/about' });
            },
          },
        ]}
      />
    </AppFrame>
  );
}
