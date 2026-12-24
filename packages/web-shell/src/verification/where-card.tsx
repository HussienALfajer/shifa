// «أين تظهر؟» (slice A-11a-03; `A11Profile`, approved 2026-12-24; spec A-11a criteria 8, 9, 49): the
// doctor's own yes or no in each clinic, and what is still missing before patients see them.
import { Switch } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useSignedIn } from '../account/data.ts';
import { dayDate } from '../auth/dates.ts';
import { Nothing, Panel } from '../clinical/panel.tsx';
import { useShell } from '../providers.tsx';
import { CheckList, type CheckRow, TEXT_LINK } from '../public-page/check-list.tsx';
import { Confirm } from '../public-page/confirm.tsx';
import { RefusedNote, useChangeable } from '../public-page/frame.tsx';
import { type Profile, type ProfileClinic, publicProfileKey, useOwnWrite } from './data.ts';
import { useVerificationText, type VerificationText } from './text.ts';

type Check = ProfileClinic['listing']['checks'][number];
type VerificationKeyOf = Parameters<VerificationText>[0];

const HOLDS = {
  verified: 'whyVerified',
  agreed: 'whyAgreed',
  has_week: 'whyWeek',
  clinic_published: 'whyPage',
  entitled: 'whyEntitled',
} as const satisfies Record<Check['key'], VerificationKeyOf>;

const DOES_NOT = {
  verified: 'whyVerifiedNotSent',
  agreed: 'whyAgreedNot',
  has_week: 'whyWeekNot',
  clinic_published: 'whyPageNot',
  entitled: 'whyEntitledNot',
} as const satisfies Record<Check['key'], VerificationKeyOf>;

const MORE: Partial<Record<string, VerificationKeyOf>> = {
  'verified in_review': 'whyVerifiedInReview',
  'verified returned': 'whyVerifiedReturned',
  'verified stopped': 'whyVerifiedStopped',
  'clinic_published stopped': 'whyPageStopped',
  'clinic_published suspended': 'whyPageSuspended',
};

function rowsOf(text: VerificationText, checks: readonly Check[]): CheckRow[] {
  return checks.map((check) => ({
    key: check.key,
    ok: check.ok,
    title: text(HOLDS[check.key]),
    detail: check.ok
      ? undefined
      : text(MORE[`${check.key} ${check.detail ?? ''}`] ?? DOES_NOT[check.key]),
    action:
      check.key === 'verified' ? (
        <Link to="/account/verification" className={TEXT_LINK}>
          {text('openVerify')}
        </Link>
      ) : undefined,
  }));
}

/** Where to say what is missing: a clinic agreed to, or the first when none shows them. */
export const unseenClinic = (clinics: readonly ProfileClinic[]): ProfileClinic | undefined =>
  clinics.find((c) => c.agreed && !c.listing.listed) ??
  (clinics.some((c) => c.listing.listed) ? undefined : clinics[0]);

export function WhereCard({ profile }: { profile: Profile }) {
  const text = useVerificationText();
  const { shell } = useShell();
  const userId = useSignedIn()?.userId ?? '';
  const write = useOwnWrite<Profile>(publicProfileKey(userId));
  const changeable = useChangeable();
  const [hiding, setHiding] = useState<ProfileClinic | null>(null);
  const set = async (clinic: ProfileClinic, agreed: boolean) => {
    const result = await write.send(clinic.clinicId, [profile.version, agreed], (commandId) =>
      shell.api.PUT('/me/public-profile/clinics/{clinicId}', {
        params: { path: { clinicId: clinic.clinicId } },
        body: { commandId, expectVersion: profile.version, agreed },
      }),
    );
    if (result.kind === 'ok') setHiding(null);
  };
  const unseen = unseenClinic(profile.clinics);
  return (
    <Panel title={text('profileWhere')} data-testid="profile-where">
      {profile.clinics.length === 0 && <Nothing>{text('profileNoClinic')}</Nothing>}
      <ul className="m-0 flex list-none flex-col divide-y divide-border-default p-0">
        {profile.clinics.map((clinic) => (
          <li
            key={clinic.clinicId}
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 text-data leading-body first:pt-0 last:pb-0"
          >
            <span className="flex min-w-0 flex-col">
              <span className="font-semibold break-words">{clinic.name}</span>
              <span className="text-caption leading-body text-text-muted">
                {clinic.listing.listed && clinic.listing.since !== null
                  ? text('profileSince', { date: dayDate(Date.parse(clinic.listing.since)) })
                  : text('profileNot')}
              </span>
            </span>
            <Switch
              checked={write.busy === clinic.clinicId && hiding === null ? true : clinic.agreed}
              disabled={!changeable || write.busy !== null}
              onCheckedChange={(on) => {
                write.clear();
                if (on) void set(clinic, true);
                else setHiding(clinic);
              }}
            >
              <span aria-hidden="true">{text('profileShow')}</span>
              <span className="sr-only">{text('profileShowIn', { clinic: clinic.name })}</span>
            </Switch>
          </li>
        ))}
      </ul>
      {hiding === null && <RefusedNote why={write.refused} />}
      {unseen && (
        <section aria-labelledby="profile-left" className="flex flex-col gap-3 pt-2">
          <h3 id="profile-left" className="m-0 text-data leading-body font-semibold">
            {text('profileLeft', { clinic: unseen.name })}
          </h3>
          <CheckList rows={rowsOf(text, unseen.listing.checks)} />
        </section>
      )}
      {hiding && (
        <Confirm
          title={text('offTitle')}
          about={hiding.name}
          action={text('offGo')}
          danger
          busy={write.busy !== null}
          refused={write.refused}
          onGo={() => void set(hiding, false)}
          onClose={() => {
            write.clear();
            setHiding(null);
          }}
        >
          <p className="m-0">
            {`${text('offText')} ${text('offStays', { count: hiding.onlineBookings })}`}
          </p>
        </Confirm>
      )}
    </Panel>
  );
}
