// A doctor's page (slice A-11a-03, spec A-11a criteria 9 to 11, 31, drawing `A11Doctor`): who they are, the
// price, the branch, then the nearest times or today's number. A doctor in two branches is asked
// for the branch before any time (criterion 31). Booking itself comes with A-11a-05: until then
// «احجز موعدًا» calls the clinic, and the times are there to read.
import type { PublicBranch, PublicDoctorPage } from '@shifa/contracts';
import { Badge, Callout, cn, Icon, Portrait } from '@shifa/ui/server';
import { clockOf, pageUrl } from '../lib/load.ts';
import { doctorName, feeLine, phoneIn, specialtyWord } from '../lib/say.ts';
import { text } from '../lib/text.ts';
import { hoursRows, nextLine } from '../lib/time.ts';
import { Booking } from './booking.tsx';
import { Frame } from './frame.tsx';
import {
  BranchFact,
  BranchMap,
  CallButton,
  Card,
  Directions,
  Fact,
  Facts,
  H1,
  H2,
  LinkButton,
  Share,
  TEXT_LINK,
} from './parts.tsx';

export interface DoctorPageProps {
  page: PublicDoctorPage;
  /** The branches to choose from, of a doctor in two; empty for one. */
  choices: PublicDoctorPage['branches'];
  agent: string;
  /** The clinic's only doctor: this is the clinic's page. */
  alone?: boolean;
}

export function DoctorPage(props: DoctorPageProps) {
  const { page, choices, alone = false } = props;
  const { doctor, branch, phone } = page;
  const name = doctorName(doctor);
  if (doctor.online === 'halted') return <HaltedPage page={page} />;
  return (
    <Frame name={page.clinicName} visits={page.address}>
      {!alone && page.others.length > 0 && (
        <a href="/" className={TEXT_LINK}>
          {text('allDoctors')}
        </a>
      )}
      <div className="site-cols gap-4 sm:gap-6">
        <About {...props} name={name} />
        <div className="flex min-w-0 flex-col gap-4">
          {choices.length > 0 && <Branches choices={choices} chosen={branch} home={alone} />}
          {(branch !== null || doctor.online === 'off') && (
            <Booking
              page={page}
              phone={phone}
              others={!alone && page.others.length > 0}
              name={name}
            />
          )}
          <BranchMap branches={branch === null ? choices.map((c) => c.branch) : [branch]} />
        </div>
      </div>
    </Frame>
  );
}

function About({ page, agent, name }: DoctorPageProps & { name: string }) {
  const { doctor, branch, phone } = page;
  const hours =
    branch === null
      ? []
      : hoursRows(clockOf(branch.timeZone), branch.hours).filter((row) => row.times !== null);
  return (
    <Card>
      <div className="flex min-w-0 items-center gap-4">
        <Portrait
          name={doctor.name}
          src={doctor.photoUrl === null ? undefined : `/api${doctor.photoUrl}`}
        />
        <div className="flex min-w-0 flex-col items-start gap-1">
          <h1 className={cn(H1, 'break-words')}>{name}</h1>
          <span className="flex flex-wrap items-center gap-2 text-data leading-heading text-text-muted">
            {specialtyWord(text, doctor.specialty)}
            {doctor.verified && <Badge tone="success">{text('verified')}</Badge>}
          </span>
        </div>
      </div>
      {doctor.text !== null && (
        <p className="m-0 text-body leading-body break-words whitespace-pre-line">{doctor.text}</p>
      )}
      <Facts>
        <Fact icon="file-text">
          <b className="font-semibold">{feeLine(text, doctor.fee)}</b>
          <small className="text-caption leading-body text-text-muted">
            {text(doctor.fee.kind === 'service' ? 'feeNote' : 'feeAtClinicNote')}
          </small>
        </Fact>
        {branch !== null && <BranchFact branch={branch} />}
        {hours.length > 0 && (
          <Fact icon="clock">
            {hours.map((row) => (
              <span key={row.days}>
                {row.days} {row.times}
              </span>
            ))}
          </Fact>
        )}
      </Facts>
      <div className="flex flex-wrap gap-2">
        <CallButton phone={phone} />
        {branch !== null && <Directions pin={branch.pin} branch={branch.name} agent={agent} />}
        <Share url={pageUrl(page.address, doctor.slug)} title={name} />
      </div>
    </Card>
  );
}

const CHOICE = cn(
  'flex min-h-(--shifa-size-control-lg) items-center justify-between gap-3 rounded-control border border-border-strong bg-bg-surface px-4 py-3 text-text-default no-underline hover:bg-selection-subtle',
  'focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-border-focus',
  'aria-[current=true]:border-brand-primary aria-[current=true]:bg-selection-default',
);

/** «في أي فرع؟»: links, so the choice works without scripts and can be shared. */
function Branches({
  choices,
  chosen,
  home,
}: {
  choices: PublicDoctorPage['branches'];
  chosen: PublicBranch | null;
  home: boolean;
}) {
  return (
    <Card>
      <h2 className={H2}>{text('whichBranch')}</h2>
      <nav aria-label={text('branchFilter')} className="flex flex-col gap-3">
        {choices.map(({ branch, next }) => {
          const on = branch.slug === chosen?.slug;
          const line = next && nextLine(clockOf(branch.timeZone), next);
          return (
            <a
              key={branch.slug}
              href={`${home ? '/' : ''}?branch=${branch.slug}`}
              aria-current={on ? 'true' : undefined}
              className={CHOICE}
            >
              <span className="flex min-w-0 flex-col leading-body">
                <b className="font-semibold">{branch.name}</b>
                {line && (
                  <small className="text-caption leading-body text-text-muted">
                    {next.kind === 'slot'
                      ? text('branchNearest', { when: line.value })
                      : `${line.label}: ${line.value}`}
                  </small>
                )}
              </span>
              {on && <Icon name="check-circle" size="md" className="text-brand-primary" />}
            </a>
          );
        })}
      </nav>
    </Card>
  );
}

/** A link kept from before the platform stopped the doctor: no reason, no «موثّق». */
function HaltedPage({
  page: { clinicName, address, doctor, phone, others },
}: Pick<DoctorPageProps, 'page'>) {
  return (
    <Frame name={clinicName} visits={address}>
      <h1 className={H1}>{doctorName(doctor)}</h1>
      <Card>
        <Callout tone="warning" title={text('haltedTitle')}>
          {phone === null
            ? text('haltedBodyNoPhone')
            : text('haltedBody', { phone: phoneIn(phone) })}
        </Callout>
        <div className="flex flex-col gap-2 sm:flex-row">
          <CallButton phone={phone} wide={false} />
          {others.length > 0 && <LinkButton href="/">{text('otherDoctors')}</LinkButton>}
        </div>
      </Card>
    </Frame>
  );
}
