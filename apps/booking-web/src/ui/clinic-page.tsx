// The clinic's page (slice A-11a-03, spec A-11a criteria 9 to 12, 30, 55, drawing `A11Clinic`): its
// doctors by their nearest time, then where each branch is and when it opens. Drawn on the server;
// the branches are links, so choosing one works without scripts.
import type { PublicBranch, PublicClinic, PublicDoctor } from '@shifa/contracts';
import { Callout, cn, DoctorCard, EmptyState, Icon } from '@shifa/ui/server';
import { Suspense } from 'react';
import { readNext } from '../lib/api.ts';
import { clockOf, pageUrl } from '../lib/load.ts';
import { doctorName, feeLine, phoneIn, shortBranch, specialtyWord } from '../lib/say.ts';
import { listOf, text } from '../lib/text.ts';
import { nextLine, openLine, soonness } from '../lib/time.ts';
import { Frame } from './frame.tsx';
import {
  BranchFact,
  BranchMap,
  CallButton,
  Card,
  Directions,
  Facts,
  H1,
  H2,
  Hours,
  LinkButton,
  PhoneFact,
  Share,
} from './parts.tsx';

type Next = PublicDoctor['branches'][number]['next'];

const CHIP = cn(
  'inline-flex min-h-(--shifa-size-control-md) items-center rounded-pill border border-border-default bg-bg-surface px-4 text-data leading-heading text-text-default no-underline hover:bg-selection-subtle',
  'focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-border-focus',
  'aria-[current=true]:border-brand-primary aria-[current=true]:bg-selection-default aria-[current=true]:font-medium',
);

function BranchChips({ branches, chosen }: { branches: PublicBranch[]; chosen?: PublicBranch }) {
  const chips = [
    { slug: undefined, name: text('allBranches') },
    ...branches.map((b) => ({ slug: b.slug, name: shortBranch(b.name) })),
  ];
  return (
    <nav aria-label={text('branchFilter')} className="flex flex-wrap items-center gap-2">
      {chips.map(({ slug, name }) => (
        <a
          key={slug ?? ''}
          href={slug === undefined ? '/' : `/?branch=${slug}`}
          aria-current={slug === chosen?.slug ? 'true' : undefined}
          className={CHIP}
        >
          {name}
        </a>
      ))}
    </nav>
  );
}

interface CardProps {
  doctor: PublicDoctor;
  branches: PublicBranch[];
  chosen?: PublicBranch;
}

/** Its nearest place among the branches shown, with the branch it is in. */
function nearest({ doctor, branches, chosen }: CardProps, given: (slug: string) => Next) {
  const places = doctor.branches
    .filter((at) => chosen === undefined || at.slug === chosen.slug)
    .map((at) => ({ next: given(at.slug), branch: branches.find((b) => b.slug === at.slug) }))
    .sort((a, b) => soonness(a.next) - soonness(b.next));
  return places[0];
}

function OneDoctor(
  props: CardProps & { next: ReturnType<typeof nearest>; late?: boolean; elsewhere?: boolean },
) {
  const { doctor, branches, chosen, next: place, late = false, elsewhere = false } = props;
  const name = doctorName(doctor);
  const next = place?.next ?? null;
  const at = branches.filter((b) => doctor.branches.some((d) => d.slug === b.slug));
  const on = doctor.online === 'on' && !elsewhere;
  const number = next?.kind === 'queue';
  const href = `/${doctor.slug}${chosen !== undefined && at.length > 1 ? `?branch=${chosen.slug}` : ''}`;
  return (
    <DoctorCard
      name={name}
      specialty={specialtyWord(text, doctor.specialty)}
      verified={doctor.verified ? text('verified') : undefined}
      photo={doctor.photoUrl === null ? undefined : `/api${doctor.photoUrl}`}
      branch={branches.length > 1 ? listOf(at.map((b) => b.name)) : undefined}
      loading={late ? text('nearestLoading') : undefined}
      next={next && place?.branch ? nextLine(clockOf(place.branch.timeZone), next) : undefined}
      fee={feeLine(text, doctor.fee)}
      action={
        <LinkButton
          href={href}
          variant={on ? 'primary' : 'secondary'}
          label={text(on ? (number ? 'takeNumberWith' : 'bookWith') : 'detailsOf', {
            doctor: name,
          })}
        >
          {text(on ? (number ? 'takeNumber' : 'book') : 'details')}
        </LinkButton>
      }
    />
  );
}

/** The doctor whose times did not come with the page (state `slow`): they follow by themselves. */
async function LateDoctor({ address, ...props }: CardProps & { address: string }) {
  const times = await readNext(address);
  const given = (slug: string): Next =>
    times.find((t) => t.slug === props.doctor.slug && t.branchSlug === slug)?.next ?? null;
  return <OneDoctor {...props} next={nearest(props, given)} />;
}

function Doctor({ address, ...props }: CardProps & { address: string }) {
  const { doctor } = props;
  const next = nearest(
    props,
    (slug) => doctor.branches.find((at) => at.slug === slug)?.next ?? null,
  );
  if (doctor.online !== 'on' || next?.next) return <OneDoctor {...props} next={next} />;
  // The other branch's times came and this one's did not: here the clinic books by phone.
  if (doctor.branches.some((at) => at.next !== null)) {
    return <OneDoctor {...props} next={next} elsewhere />;
  }
  return (
    <Suspense fallback={<OneDoctor {...props} next={next} late />}>
      <LateDoctor address={address} {...props} />
    </Suspense>
  );
}

export interface ClinicPageProps {
  clinic: PublicClinic;
  /** `?branch=`: one branch's doctors and hours. */
  branch: string | undefined;
  agent: string;
}

export function ClinicPage({ clinic, branch, agent }: ClinicPageProps) {
  const branches = clinic.branches ?? [];
  const chosen = branches.length > 1 ? branches.find((b) => b.slug === branch) : undefined;
  const shown = chosen === undefined ? branches : [chosen];
  const doctors = (clinic.doctors ?? []).filter(
    (d) => chosen === undefined || d.branches.some((at) => at.slug === chosen.slug),
  );
  const cities = new Set(shown.flatMap((b) => (b.city === null ? [] : [b.city])));
  const where = [listOf(shown.map((b) => b.name)), ...(cities.size === 1 ? cities : [])].join(
    text('rangeJoin'),
  );
  const open = openLine(clockOf(shown[0]?.timeZone ?? 'Asia/Damascus'), shown);
  const byPhone = doctors.length > 0 && doctors.every((d) => d.online !== 'on');
  return (
    <Frame name={clinic.name} visits={clinic.address}>
      <div className="flex flex-col gap-3">
        <h1 className={H1}>{clinic.name}</h1>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-data leading-body">
          {shown.length > 0 && (
            <span className="inline-flex items-center gap-2">
              <Icon name="buildings" className="text-icon-muted" />
              {where}
            </span>
          )}
          {open !== null && (
            <span className="inline-flex items-center gap-2">
              <Icon name="clock" className="text-icon-muted" />
              {open}
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <CallButton phone={clinic.phone} />
          <Share url={pageUrl(clinic.address)} title={clinic.name} />
        </div>
      </div>
      {byPhone && clinic.phone !== null && (
        <Callout tone="info" icon="phone" title={text('offTitle')}>
          {text('offBody', { phone: phoneIn(clinic.phone) })}
        </Callout>
      )}
      <section className="flex flex-col gap-3" aria-labelledby="doctors">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="doctors" className={H2}>
            {text('doctors')}
          </h2>
          {branches.length > 1 && (
            <BranchChips branches={branches} {...(chosen === undefined ? {} : { chosen })} />
          )}
        </div>
        {doctors.length === 0 ? (
          <EmptyState
            icon="stethoscope"
            title={text('noDoctors')}
            description={text('noDoctorsBody')}
          />
        ) : (
          <div className="grid gap-3 sm:gap-4 md:grid-cols-2">
            {doctors.map((doctor) => (
              <Doctor
                key={doctor.slug}
                address={clinic.address}
                doctor={doctor}
                branches={branches}
                {...(chosen === undefined ? {} : { chosen })}
              />
            ))}
          </div>
        )}
      </section>
      {shown.length > 0 && <Places branches={shown} agent={agent} />}
    </Frame>
  );
}

function Places({ branches, agent }: { branches: PublicBranch[]; agent: string }) {
  return (
    <Card>
      <h2 className={H2}>{text('addressAndHours')}</h2>
      <div className="site-cols gap-4 sm:gap-6">
        <div className="flex min-w-0 flex-col gap-4">
          {branches.map((b) => (
            <div
              key={b.slug}
              className="flex flex-col gap-3 border-t border-border-default pt-4 first:border-t-0 first:pt-0"
            >
              <Facts>
                <BranchFact branch={b} />
                <PhoneFact phone={b.phone} />
              </Facts>
              <Hours clock={clockOf(b.timeZone)} hours={b.hours} />
              <div className="flex">
                <Directions pin={b.pin} branch={b.name} agent={agent} size="sm" />
              </div>
            </div>
          ))}
        </div>
        <BranchMap branches={branches} />
      </div>
    </Card>
  );
}
