// «كما يراها المريض» (slice B-02-05; spec B-02a criterion 16; design/screens/dental-plans/send): the copy
// the server prepared, in the words and the order of the patient's app
// (apps/patient-app/lib/src/screens/file/plan/), without its buttons.
import type { Schemas } from '@shifa/api-client-ts';
import { groupsIn } from '@shifa/dental-plans';
import type { PatientPlanKey } from '@shifa/i18n';
import { Badge } from '@shifa/ui';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { dayIn, fullDate, wallClock } from '../../appointments/time.ts';
import type { WireMoney } from '../../billing/format.ts';
import { leadFirst } from './draft.ts';
import { type PlanWords, SUM_ORDER } from './place.ts';

export type PlanCopy = Schemas['PlanCopy'];
type CopyItem = PlanCopy['items'][number];
type Text = (key: PatientPlanKey, values?: Record<string, unknown>) => string;

/** A name that says it is a phase already is not told so twice. */
function phaseTitle(text: Text, name: string | null, at: number): string {
  const nth = text('phaseNth', { nth: `p${String(at + 1)}`, number: at + 1 });
  if (name === null) return nth;
  const [phase = nth] = nth.split(' ');
  return name.startsWith(phase) ? name : text('phaseNamed', { phase: nth, name });
}

/** «السن 46 · ضرس تحت، يمينك · معالجة لبّية لرحى». */
function detailOf(text: Text, { teeth, place, name }: CopyItem): string {
  const [one] = teeth;
  const at =
    one === undefined
      ? [place]
      : teeth.length === 1
        ? [text('tooth', { number: one.tooth }), one.words]
        : [text('teeth', { numbers: teeth.map((t) => t.tooth).join('، ') })];
  return [...at, name].filter((w) => w !== null && w !== '').join(' · ');
}

function notesOf(
  text: Text,
  money: (m: WireMoney) => string,
  item: CopyItem,
  zone: string,
): string[] {
  const { state, doneOn, charged, mark, appointment, net } = item;
  const day = (on: string) => fullDate(on);
  const stands = {
    offered: [],
    accepted: [text('accepted')],
    declined: [text('declined')],
    expired: [text('expiredItem')],
    cancelled: [text('cancelled')],
    done: [doneOn === null ? text('done') : text('doneOn', { date: day(doneOn) })],
  } as const satisfies Record<CopyItem['state'], readonly string[]>;
  return [
    ...stands[state],
    ...(charged && state !== 'done' ? [text('charged')] : []),
    ...(mark?.kind === 'new' ? [text('markNew')] : []),
    ...(mark?.was ? [text('markPrice', { was: money(mark.was), now: money(net) })] : []),
    ...(appointment === null
      ? []
      : [
          text('bookedAt', {
            date: day(dayIn(appointment.startsAt, zone)),
            time: wallClock(appointment.startsAt, zone),
          }),
        ]),
  ];
}

const Quiet = ({ children }: { children: ReactNode }) => (
  <p className="m-0 text-caption leading-body text-text-muted">{children}</p>
);

export function PatientPlan({
  copy,
  label,
  words: { money },
  zone,
}: {
  copy: PlanCopy;
  label: string;
  words: PlanWords;
  zone: string;
}) {
  const { t } = useTranslation('patientPlan');
  const text: Text = (key, values) => t(key, values ?? {});
  const card = (item: CopyItem) => {
    const notes = notesOf(text, money, item, zone);
    return (
      <li
        key={item.id}
        className="flex min-w-0 flex-col gap-1 rounded-surface border border-border-default bg-bg-surface p-3"
      >
        {item.choice?.recommended === true && item.state !== 'cancelled' && (
          <span className="flex">
            <Badge tone="brand">{text('recommended')}</Badge>
          </span>
        )}
        <span className="flex items-baseline justify-between gap-3">
          <b className="min-w-0 font-semibold">{item.plain}</b>
          <b className="shrink-0 font-semibold tabular-nums">
            <bdi>{money(item.net)}</bdi>
          </b>
        </span>
        <Quiet>{detailOf(text, item)}</Quiet>
        {item.before !== null && (
          <Quiet>{text('beforeDiscount', { price: money(item.before) })}</Quiet>
        )}
        {notes.length > 0 && <Quiet>{notes.join(' · ')}</Quiet>}
      </li>
    );
  };
  const amounts = (of: 'net' | 'accepted' | 'waiting') =>
    SUM_ORDER.flatMap((c) =>
      copy.totals
        .filter((sum) => sum.currency === c && !/^0+$/.test(sum[of].minor))
        .map((sum) => money(sum[of])),
    );
  const taken = amounts('accepted');
  // What was accepted and what still waits are two: the second is not owed.
  const sums =
    taken.length === 0
      ? [{ label: text('sumPlan'), rows: amounts('net') }]
      : [
          { label: text('sumAccepted'), rows: taken },
          { label: text('sumWaiting'), rows: amounts('waiting') },
        ];
  const isOpenChoice = copy.items.some((i) => i.choice !== null && i.state === 'offered');
  return (
    // biome-ignore lint/a11y/useSemanticElements: what a phone shows, not a set of fields.
    <div
      role="group"
      aria-label={label}
      className="mx-auto flex w-full max-w-(--shifa-width-90) flex-col gap-3 rounded-overlay border border-border-default bg-bg-app p-4 text-body leading-body"
    >
      <h3 className="m-0 text-heading-sm leading-heading font-bold">
        {text('title', { to: 'self', name: '' })}
      </h3>
      <Quiet>
        {`${copy.doctorName} · ${text('validUntil', { date: fullDate(copy.validUntil) })}`}
      </Quiet>
      {copy.phases.map(({ name }, at) => {
        const groups = groupsIn(copy.items, at);
        if (groups.length === 0) return null;
        const title = phaseTitle(text, name, at);
        return (
          <section key={title} aria-label={title} className="flex min-w-0 flex-col gap-2">
            <h4 className="m-0 text-body leading-heading font-semibold">{title}</h4>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {groups.map((group) => {
                const [one] = group;
                if (one === undefined) return null;
                if (group.length === 1) return card(one);
                return (
                  <li
                    key={one.choice?.groupId}
                    className="flex min-w-0 flex-col gap-2 rounded-surface border border-dashed border-border-strong p-3"
                  >
                    <Quiet>{text('choice')}</Quiet>
                    <ul className="m-0 flex list-none flex-col gap-2 p-0">
                      {leadFirst(group).map(card)}
                    </ul>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {sums.map(
        ({ label: of, rows }) =>
          rows.length > 0 && (
            <div key={of} className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span>{of}</span>
              <b className="flex flex-col items-end font-semibold tabular-nums">
                {rows.map((row) => (
                  <bdi key={row}>{row}</bdi>
                ))}
              </b>
            </div>
          ),
      )}
      {isOpenChoice && <Quiet>{text('sumNote')}</Quiet>}
      <Quiet>{text('pricesNote')}</Quiet>
    </div>
  );
}
