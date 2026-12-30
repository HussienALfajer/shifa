// The treatments of a plan, by phase (slice B-02-03; design/screens/dental-plans/draft, offered, accepted,
// part, declined): where each stands, what it costs, how the patient answered, and, while the plan is
// written, what can be done with it. The ways to treat one place stand together in a frame.
import {
  Badge,
  type BadgeTone,
  Card,
  CardBody,
  CardHeader,
  cn,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@shifa/ui';
import type { ReactNode } from 'react';
import { dayIn, fullDate, wallClock } from '../../appointments/time.ts';
import { ItemConsent } from '../consents/marks.tsx';
import { type AnyItem, isFull, leadFirst, type PlanItem, type ShownPhase } from './draft.ts';
import { grossOf, minorOf, type Place, type PlanWords, phaseWord } from './place.ts';
import type { PlansText } from './words.ts';

const TONE = {
  draft: 'neutral',
  offered: 'info',
  accepted: 'success',
  declined: 'neutral',
  expired: 'warning',
  done: 'success',
  cancelled: 'neutral',
  impossible: 'danger',
} as const satisfies Record<PlanItem['state'], BadgeTone>;
/** Nothing comes of it any more. */
const GONE: readonly PlanItem['state'][] = ['declined', 'cancelled', 'impossible'];

export type Act = 'discount' | 'instead' | 'lead' | 'sooner' | 'later' | 'remove' | 'again';
export interface RowActs {
  /** What can be done with it now; null: nothing. */
  readonly of: (item: PlanItem) => ReadonlyMap<Act, boolean> | null;
  readonly on: (act: Act, item: PlanItem) => void;
  readonly disabled: boolean;
}
const ACT = {
  discount: 'actDiscount',
  instead: 'actInstead',
  lead: 'actRecommend',
  sooner: 'actSooner',
  later: 'actLater',
  remove: 'actRemove',
  again: 'actAgain',
} as const;

/** «46» in its box, wide enough for «35 إلى 37». */
export function PlaceBox({ place, words }: { place: Place; words: PlanWords }) {
  const isNumber = place.teeth.length === 1;
  return (
    <span
      className={cn(
        'flex min-h-9 shrink-0 items-center justify-center rounded-control border border-border-strong px-2 text-center font-semibold tabular-nums',
        isNumber ? 'min-w-11' : 'w-(--shifa-width-14) text-caption sm:w-(--shifa-width-22)',
      )}
    >
      {words.at(place)}
    </span>
  );
}

/** How the price came to be; to reception, only what was taken off. */
function aboutPrice(item: AnyItem, { text, money, off }: PlanWords): string[] {
  const { net } = item;
  if (net === undefined) return [];
  if (!isFull(item)) {
    const less = BigInt(item.before?.minor ?? net.minor) - BigInt(net.minor);
    return less > 0n
      ? [text('discountAmount', { amount: money(minorOf(net.currency, less)) })]
      : [];
  }
  const { unitPrice, count, discount, part, per } = item;
  if (unitPrice === undefined) return [];
  const price = money(unitPrice);
  return [
    ...(count === 1
      ? []
      : [per === 'unit' ? text('unitsTimes', { count, price }) : `${String(count)} × ${price}`]),
    ...(discount
      ? [
          discount.kind === 'percent'
            ? text('discountPercent', { percent: off(discount, net.currency).replace('%', '') })
            : text('discountAmount', { amount: off(discount, net.currency) }),
        ]
      : []),
    ...(part === undefined || part.minor === '0'
      ? []
      : [text('discountPart', { amount: money(part) })]),
  ];
}

function Price({ item, words }: { item: AnyItem; words: PlanWords }) {
  const { money } = words;
  const { net } = item;
  const gross = grossOf(item);
  if (net === undefined || gross === null) return null;
  const isLess = BigInt(net.minor) < BigInt(gross.minor);
  const about = aboutPrice(item, words);
  return (
    <span
      className={cn(
        'ms-auto flex flex-col items-end text-end tabular-nums',
        GONE.includes(item.state) && 'text-text-muted line-through',
      )}
    >
      {isLess && (
        <s className="text-caption leading-body text-text-muted">
          <bdi>{money(gross)}</bdi>
        </s>
      )}
      <b className="font-semibold">
        <bdi>{money(net)}</bdi>
      </b>
      {about.length > 0 && (
        <small className="text-caption leading-body text-text-muted">{about.join(' · ')}</small>
      )}
    </span>
  );
}

function RowMenu({ item, acts, words }: { item: PlanItem; acts: RowActs; words: PlanWords }) {
  const { text, at } = words;
  const can = acts.of(item);
  if (can === null) return null;
  return (
    <Menu
      onAction={(act) => {
        acts.on(act as Act, item);
      }}
    >
      <MenuTrigger
        icon="dots"
        variant="ghost"
        disabled={acts.disabled}
        aria-label={text('optionsOf', { name: item.name, at: at(item) })}
      />
      <MenuContent>
        {[...can].map(([act, may]) => (
          <MenuItem key={act} value={act} disabled={!may} danger={act === 'remove'}>
            {text(ACT[act])}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}

/** «محجوز 12/01/2027 الساعة 10:30»; also of one that was taken back: its appointment stands. */
function Booked({ item: { appointment }, zone, text }: OfRow & { text: PlansText }) {
  if (appointment === null) return null;
  const { startsAt } = appointment;
  return (
    <Badge tone="info">
      {text('bookedAt', { date: fullDate(dayIn(startsAt, zone)), time: wallClock(startsAt, zone) })}
    </Badge>
  );
}

interface OfRow {
  item: AnyItem;
  /** The branch's, for the time of an appointment. */
  zone: string;
}
function Row({
  item,
  zone,
  acts,
  words,
  isLeading = item.choice?.recommended === true,
}: OfRow & {
  acts: RowActs | null;
  words: PlanWords;
  /** The one that is recommended, while the choice is open. */
  isLeading?: boolean;
}) {
  const { text, where } = words;
  const { state, doneOn } = item;
  const isGone = GONE.includes(state);
  // What stands on no record was added from the list: the dentist's own matter.
  const isListed = isFull(item) && item.recordIds.length === 0;
  const caption = [where(item), isListed ? text('fromList') : '']
    .filter((w) => w !== '')
    .join(' · ');
  return (
    <li
      data-testid="plan-item"
      data-state={state}
      className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 py-3"
    >
      {isLeading && (
        <span className="flex basis-full">
          <Badge tone="brand">{text('recommended')}</Badge>
        </span>
      )}
      <PlaceBox place={item} words={words} />
      <div className="flex min-w-0 flex-1 basis-(--shifa-width-24) flex-col gap-0.5 sm:basis-(--shifa-width-37-5)">
        <b className={cn('font-semibold', isGone && 'text-text-muted line-through')}>{item.name}</b>
        {caption !== '' && (
          <span className="text-caption leading-body text-text-muted">{caption}</span>
        )}
        {state !== 'draft' && (
          <span className="flex flex-wrap gap-2">
            <Badge tone={TONE[state]}>
              {state === 'done' && doneOn !== null
                ? text('itemDoneOn', { date: fullDate(doneOn) })
                : text(`item_${state}`)}
            </Badge>
            {item.unaccepted && <Badge tone="warning">{text('unaccepted')}</Badge>}
            {isFull(item) && <ItemConsent item={item} />}
            <Booked {...{ item, zone, text }} />
          </span>
        )}
      </div>
      <Price item={item} words={words} />
      {acts !== null && isFull(item) && <RowMenu item={item} acts={acts} words={words} />}
    </li>
  );
}

/** A line between the rows. */
const LINED = 'm-0 flex list-none flex-col divide-y divide-border-default p-0';

function Choice({
  group,
  row,
  text,
}: {
  group: readonly AnyItem[];
  row: (item: AnyItem, isLeading: boolean) => ReactNode;
  text: PlansText;
}) {
  const isTaken = group.some((i) => i.state === 'accepted' || i.state === 'done');
  const isLead = (i: AnyItem) => i.choice?.recommended === true;
  return (
    <li className="my-2 min-w-0 rounded-surface border border-dashed border-border-strong p-3">
      <p className="m-0 text-caption leading-body text-text-muted">
        {text(isTaken ? 'choiceTaken' : 'choiceRecommended')}
      </p>
      <ul className={LINED}>{leadFirst(group).map((i) => row(i, isLead(i) && !isTaken))}</ul>
    </li>
  );
}

export function Phases({
  phases,
  acts,
  words,
  zone,
}: {
  phases: readonly ShownPhase[];
  acts: RowActs | null;
  words: PlanWords;
  zone: string;
}) {
  const { text } = words;
  const row = (item: AnyItem, isLeading?: boolean) => (
    <Row
      key={item.id}
      {...{ item, acts, words, zone }}
      {...(isLeading === undefined ? {} : { isLeading })}
    />
  );
  return phases.map(({ name, groups }, place) => (
    <Card key={groups[0]?.[0]?.id ?? place}>
      <CardHeader title={phaseWord(text, name, place)} />
      <CardBody>
        <ul className={LINED}>
          {groups.map((group) => {
            const [one] = group;
            if (one === undefined) return null;
            if (group.length === 1) return row(one);
            return <Choice key={one.choice?.groupId} group={group} row={row} text={text} />;
          })}
        </ul>
      </CardBody>
    </Card>
  ));
}
