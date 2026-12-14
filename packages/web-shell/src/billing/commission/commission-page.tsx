// «عمولة الأطباء» (slice A-06-10 checkpoint 4; drawing `A06Commission`, approved 2026-12-11; spec
// A-06 criteria 29, 53; gaps 59–62): each doctor with the rule in force, or «بلا قاعدة» with when
// they joined and what was collected for them since; the chosen doctor's new rule and earlier
// rules. The doctor without a rule opens first. For `billing.setup.manage`; support and offline
// read; the accountant gets the denied page and reads nothing. The statement itself is A-12's.
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import {
  Badge,
  Button,
  Callout,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  Skeleton,
} from '@shifa/ui';
import { useState } from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { todayIn } from '../../scheduling/format.ts';
import { formatPrice } from '../format.ts';
import { BillingFrame, type BillingPlace } from '../frame.tsx';
import { type CommissionDoctor, type CommissionRule, useCommissionRules } from '../setup-data.ts';
import { CURRENCY_SYMBOL, useBillingText } from '../text.ts';
import { dayText } from './example.ts';
import { RuleForm } from './rule-form.tsx';

const LIST = new Intl.ListFormat('ar', { type: 'conjunction' });
const cell = 'border-b border-border-default px-3 py-2 text-start align-top';

export function BillingCommissionPage() {
  const text = useBillingText();
  return (
    <BillingFrame
      tab="commission"
      title={text('commissionTitle')}
      subtitle={(place) => (place.access.setup ? <Subtitle place={place} /> : place.clinicName)}
    >
      {(place) =>
        place.access.setup ? (
          <CommissionBody place={place} />
        ) : (
          <EmptyState
            icon="eye-slash"
            title={text('deniedCommissionTitle')}
            description={text('deniedCommissionText')}
          />
        )
      }
    </BillingFrame>
  );
}

function Subtitle({ place }: { place: BillingPlace }) {
  const text = useBillingText();
  const count = useCommissionRules(place.tenantId).data?.length;
  return count === undefined
    ? place.clinicName
    : text('commissionSubtitle', { clinic: place.clinicName, count });
}

function CommissionBody({ place }: { place: BillingPlace }) {
  const text = useBillingText();
  const online = useOnline();
  const query = useCommissionRules(place.tenantId);
  const [picked, setPicked] = useState<string | null>(null);
  if (query.isPending) {
    return (
      <div aria-busy="true" aria-label={text('loadingRules')} className="flex flex-col gap-3">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }
  if (query.isError) {
    return (
      <EmptyState
        icon="warning"
        title={text('rulesFailedTitle')}
        description={text('adminFailedText')}
        actions={
          <Button variant="secondary" onClick={() => void query.refetch()}>
            {text('retry')}
          </Button>
        }
      />
    );
  }
  const doctors = query.data;
  if (doctors.length === 0) {
    return (
      <EmptyState icon="users" title={text('noDoctorsTitle')} description={text('noDoctorsText')} />
    );
  }
  const readOnly = place.access.support || !online;
  const chosen =
    doctors.find((d) => d.memberId === picked) ??
    doctors.find((d) => d.current === null) ??
    doctors[0];
  const today = todayIn(DEFAULT_TIME_ZONE);
  const monthStart = `${today.slice(0, 8)}01`;
  return (
    <div className="flex flex-col gap-5">
      {place.access.support ? (
        <Callout tone="info" title={text('supportTitle')}>
          {text('supportCommissionText')}
        </Callout>
      ) : (
        !online && (
          <Callout tone="warning" icon="wifi-slash" title={text('offlineCommissionTitle')}>
            {text('offlineCommissionText')}
          </Callout>
        )
      )}
      {chosen?.current === null && <NoRuleNotice doctor={chosen} />}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        <Card className="min-w-0 flex-1">
          <CardHeader
            headingLevel={2}
            title={text('doctorsTitle')}
            description={text('doctorsSub')}
          />
          <CardBody>
            <DoctorTable doctors={doctors} onOpen={setPicked} />
          </CardBody>
        </Card>
        {!readOnly && chosen !== undefined && (
          <div className="flex flex-col gap-5 lg:w-(--shifa-width-120)">
            <RuleForm
              key={`${chosen.memberId}:${chosen.current?.at ?? ''}`}
              tenantId={place.tenantId}
              doctor={chosen}
              today={today}
              monthStart={monthStart}
            />
            {chosen.history.length > 0 && <EarlierRules history={chosen.history} />}
          </div>
        )}
      </div>
    </div>
  );
}

function NoRuleNotice({ doctor }: { doctor: CommissionDoctor }) {
  const text = useBillingText();
  const date = dayText(doctor.joinedAt);
  const amounts = doctor.collectedSinceJoin.map(
    (m) => `${formatPrice(m)} ${text(CURRENCY_SYMBOL[m.currency])}`,
  );
  return (
    <Callout tone="warning" title={text('noRuleTitle', { name: doctor.name })}>
      {amounts.length === 0
        ? text('noRuleNothing', { date })
        : text('noRuleText', { amounts: LIST.format(amounts), date })}
    </Callout>
  );
}

function useLabWords() {
  const text = useBillingText();
  return (rule: CommissionRule, short: boolean) => {
    if (rule.lab === 'off') return text(short ? 'labOffShort' : 'labOff');
    if (rule.lab === 'full') return text(short ? 'labFullShort' : 'labFull');
    return text(short ? 'labPartShort' : 'labPart', { pct: rule.labPct ?? '' });
  };
}

function DoctorTable({
  doctors,
  onOpen,
}: {
  doctors: readonly CommissionDoctor[];
  onOpen: (id: string) => void;
}) {
  const text = useBillingText();
  const lab = useLabWords();
  const heads = ['colDoctor', 'colPct', 'colFrom', 'colLab'] as const;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-data">
        <thead>
          <tr>
            {heads.map((h) => (
              <th key={h} scope="col" className={`${cell} font-semibold text-text-muted`}>
                {text(h)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {doctors.map((d) => (
            <tr key={d.memberId}>
              <td className={cell}>
                <div className="flex flex-col items-start gap-0.5">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      onOpen(d.memberId);
                    }}
                  >
                    {d.name}
                  </Button>
                  <span className="text-caption text-text-muted">
                    {[d.specialty, ...d.branchNames].filter((x) => x !== null).join(' · ')}
                  </span>
                </div>
              </td>
              {d.current === null ? (
                <>
                  <td className={cell}>
                    <Badge tone="warning">{text('noRule')}</Badge>
                  </td>
                  <td className={`${cell} text-text-muted`}>
                    {text('joinedOn', { date: dayText(d.joinedAt) })}
                  </td>
                  <td className={cell} />
                </>
              ) : (
                <>
                  <td className={`${cell} tabular-nums`}>
                    {text('pctValue', { pct: d.current.pct })}
                  </td>
                  <td className={`${cell} text-text-muted`}>
                    {text('ruleFrom', { date: dayText(d.current.effectiveFrom) })}
                  </td>
                  <td className={`${cell} text-text-muted`}>{lab(d.current, false)}</td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function EarlierRules({ history }: { history: readonly CommissionRule[] }) {
  const text = useBillingText();
  const lab = useLabWords();
  return (
    <Card>
      <CardHeader
        headingLevel={2}
        title={text('rulesEarlier')}
        description={text('rulesEarlierSub')}
      />
      <CardBody>
        <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-2 text-data">
          {history.map((r) => (
            <div key={`${r.effectiveFrom}-${r.at}`} className="contents">
              <dt className="text-text-muted">
                {r.byName === null
                  ? text('ruleWhenNoName', { date: dayText(r.effectiveFrom) })
                  : text('ruleWhen', { date: dayText(r.effectiveFrom), name: r.byName })}
              </dt>
              <dd className="m-0 tabular-nums">
                {`${text('pctValue', { pct: r.pct })} · ${lab(r, true)}`}
              </dd>
            </div>
          ))}
        </dl>
      </CardBody>
    </Card>
  );
}
