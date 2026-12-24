// «ظهوري للمرضى» at `/account/public-profile` (slice A-11a-03; `A11Profile`, approved 2026-12-24; spec
// A-11a criteria 8 to 10, 12, 49, 51): where the doctor appears, their photo and text, and themselves
// as a patient reads them.
import { Avatar, Badge, Callout } from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import { useProfile, useSignedIn } from '../account/data.ts';
import { Panel } from '../clinical/panel.tsx';
import { TEXT_LINK } from '../public-page/check-list.tsx';
import { Failed, Loading } from '../public-page/frame.tsx';
import { specialtyWord, titled, usePublicPageText } from '../public-page/text.ts';
import { AboutCard } from './about-card.tsx';
import {
  isDoctor,
  type Profile,
  usePublicProfile,
  useVerification,
  type Verification,
} from './data.ts';
import { DoctorFrame } from './frame.tsx';
import { useVerificationText } from './text.ts';
import { WhereCard } from './where-card.tsx';

function PreviewCard({
  profile,
  verification,
  name,
  words,
}: {
  profile: Profile;
  verification: Verification;
  name: string;
  words: string;
}) {
  const text = useVerificationText();
  const page = usePublicPageText();
  const known = verification.approved ?? verification.pending?.details;
  const pages = profile.clinics.filter((c) => c.page !== null);
  // What every clinic keeps off its page is read by no patient.
  const hidden = (part: 'photo' | 'text') =>
    profile.clinics.length > 0 && profile.clinics.every((c) => c.hiddenByClinic[part]);
  const photo = hidden('photo') ? null : profile.photo;
  const shown = hidden('text') ? '' : words.trim();
  return (
    <Panel title={text('previewTitle')} data-testid="profile-preview">
      <div className="rounded-surface border border-border-default bg-bg-app p-4">
        <div className="flex flex-col gap-2 rounded-control border border-border-default bg-bg-surface p-4">
          <div className="flex items-center gap-3">
            <Avatar name={name} src={photo ?? undefined} size="lg" />
            <div className="flex min-w-0 flex-col gap-1">
              <strong className="text-heading-sm leading-heading font-semibold break-words">
                {name}
              </strong>
              <span className="flex flex-wrap items-center gap-2 text-data leading-body text-text-muted">
                {known && specialtyWord(page, known.specialty)}
                {verification.state === 'verified' && (
                  <Badge tone="success" icon="check-circle">
                    {text('stateVerified')}
                  </Badge>
                )}
              </span>
            </div>
          </div>
          <p className="m-0 text-data leading-body break-words whitespace-pre-line">
            {shown === '' ? <span className="text-text-muted">{text('previewEmpty')}</span> : shown}
          </p>
        </div>
      </div>
      {pages.map((clinic) => (
        <a
          key={clinic.clinicId}
          href={clinic.page ?? undefined}
          target="_blank"
          rel="noreferrer"
          className={TEXT_LINK}
        >
          {pages.length === 1 ? text('openMine') : text('openMineIn', { clinic: clinic.name })}
        </a>
      ))}
    </Panel>
  );
}

function Whole({
  profile,
  verification,
  myName,
}: {
  profile: Profile;
  verification: Verification;
  myName: string;
}) {
  const text = useVerificationText();
  const page = usePublicPageText();
  const [typed, setTyped] = useState(profile.text ?? '');
  const name = titled(
    page,
    (verification.approved ?? verification.pending?.details)?.name ?? myName,
  );
  return (
    <>
      {verification.approved === null && verification.state !== 'stopped' && (
        <Callout tone="info" title={text('notVerifiedTitle')}>
          {text('notVerifiedText')}
        </Callout>
      )}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-5 xl:col-span-2">
          <WhereCard profile={profile} />
          <AboutCard profile={profile} name={name} typed={typed} onTyped={setTyped} />
        </div>
        <PreviewCard profile={profile} verification={verification} name={name} words={typed} />
      </div>
    </>
  );
}

export function DoctorProfilePage() {
  const text = useVerificationText();
  const session = useSignedIn();
  const allowed = isDoctor(session);
  const profile = usePublicProfile(allowed);
  const verification = useVerification(allowed);
  const me = useProfile(session?.userId ?? '');
  let body: ReactNode;
  if (profile.data && verification.data && !me.isPending)
    body = (
      <Whole profile={profile.data} verification={verification.data} myName={me.data?.name ?? ''} />
    );
  else if (profile.isError || verification.isError)
    body = (
      <Failed
        retry={() => {
          void profile.refetch();
          void verification.refetch();
        }}
      />
    );
  else body = <Loading />;
  return (
    <DoctorFrame tab="profile" deniedTitle={text('deniedProfileTitle')}>
      {body}
    </DoctorFrame>
  );
}
