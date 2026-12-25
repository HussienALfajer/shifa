// «توثيق الأطباء» at `/verification` on admin web (slice A-11a-03; `A11VerifyQueue`, approved
// 2026-12-24; spec A-11a criteria 3, 4, 48, 63): the requests, the branch places and the licences that
// end, the oldest first, and every doctor by name.
import {
  Badge,
  type BadgeTone,
  Button,
  Card,
  cn,
  EmptyState,
  type IconName,
  Input,
} from '@shifa/ui';
import { Link, useSearch } from '@tanstack/react-router';
import { type ReactNode, useEffect, useState } from 'react';
import { dayDate } from '../../auth/dates.ts';
import { ChipNav } from '../../chip-nav.tsx';
import { Failed, Loading } from '../../public-page/frame.tsx';
import { useVerificationText, type VerificationText, waited } from '../../verification/text.ts';
import { AdminFrame } from '../admin-frame.tsx';
import { buttonLinkClass } from '../button-link.tsx';
import { isSearch, QUEUE_LISTS, type QueueItem, type QueueList, useQueue } from './data.ts';

type Key = Parameters<VerificationText>[0];

const TAB = {
  waiting: 'queueWaiting',
  places: 'queuePlaces',
  licences: 'queueLicences',
  all: 'queueAll',
} as const satisfies Record<QueueList, Key>;
const FOOT: Partial<Record<QueueList, Key>> = {
  waiting: 'queueFootWaiting',
  places: 'queueFootPlaces',
  licences: 'queueFootLicences',
};
const EMPTY = {
  waiting: 'queueEmptyTitle',
  places: 'queueEmptyPlaces',
  licences: 'queueEmptyLicences',
  all: 'queueEmptyAll',
} as const satisfies Record<QueueList, Key>;

const DAY_MS = 24 * 60 * 60_000;
/** We answer in two working days: a request older than this stands out. */
const LATE_MS = 2 * DAY_MS;
const SOON_DAYS = 14;

const STATE: Partial<Record<QueueItem['state'], readonly [BadgeTone, IconName, Key]>> = {
  returned: ['warning', 'warning', 'itemReturned'],
  verified: ['success', 'check-circle', 'itemVerified'],
  stopped: ['danger', 'x-circle', 'itemStopped'],
  not_sent: ['neutral', 'minus', 'itemNotSent'],
  checked: ['success', 'check-circle', 'itemOk'],
};

/** What it is about, with a line under it. */
function about(text: VerificationText, item: QueueItem): [string, string] {
  const since = dayDate(Date.parse(item.since));
  switch (item.kind) {
    case 'first':
      return [text('kindFirst'), text('sentOn', { date: since })];
    case 'resent':
      return [text('kindResent'), text('sentOn', { date: since })];
    case 'change':
      return [text('kindChange'), text('kindChangeText')];
    case 'place':
      return [text('kindPlace'), text('kindPlaceText')];
    case 'licence': {
      const ended = Date.parse(item.since) + DAY_MS < Date.now();
      return [text(ended ? 'kindLicenceEnded' : 'kindLicence', { date: since }), ''];
    }
  }
}

function badgeOf(
  text: VerificationText,
  list: QueueList,
  item: QueueItem,
): readonly [BadgeTone, IconName, string] {
  const at = Date.parse(item.since);
  if (list === 'licences') {
    const days = Math.floor(at / DAY_MS) - Math.floor(Date.now() / DAY_MS);
    return [
      days <= SOON_DAYS ? 'warning' : 'neutral',
      days <= SOON_DAYS ? 'warning' : 'clock',
      days < 0 ? text('agoDays', { count: -days }) : text('inDays', { count: days }),
    ];
  }
  const known = STATE[item.state];
  if (known) return [known[0], known[1], text(known[2])];
  const late = Date.now() - at > LATE_MS;
  return [
    late ? 'warning' : 'neutral',
    late ? 'warning' : 'clock',
    text('waits', { time: waited(text, item.since) }),
  ];
}

const SMALL =
  'min-h-(--shifa-size-control-sm) pointer-coarse:min-h-(--shifa-size-control-md) px-4 text-data';

function Row({ item, list }: { item: QueueItem; list: QueueList }) {
  const text = useVerificationText();
  const [what, under] = about(text, item);
  const [tone, icon, word] = badgeOf(text, list, item);
  const review = item.state === 'in_review' || item.state === 'waiting';
  return (
    <li className="flex flex-col items-start gap-2 px-4 py-3 text-data leading-body md:grid md:grid-cols-4 md:items-center md:gap-4">
      <span className="flex min-w-0 flex-col">
        <span className="font-semibold break-words">{item.name}</span>
        <span className="text-caption leading-body text-text-muted">
          {[item.clinic, item.city].filter((part) => part !== null).join(' · ')}
        </span>
      </span>
      <span className="flex min-w-0 flex-col">
        <span>{what}</span>
        {under !== '' && <span className="text-caption leading-body text-text-muted">{under}</span>}
      </span>
      <span>
        <Badge tone={tone} icon={icon}>
          {word}
        </Badge>
      </span>
      <Link
        to={item.kind === 'place' ? '/verification/places/$id' : '/verification/$id'}
        params={{ id: item.id }}
        search={list === 'waiting' ? {} : { list }}
        className={cn(buttonLinkClass('secondary'), SMALL, 'md:justify-self-end')}
        aria-label={text(review ? 'queueReviewOf' : 'queueOpenOf', { name: item.name })}
      >
        {text(review ? 'queueReview' : 'queueOpen')}
      </Link>
    </li>
  );
}

/** The list named in the address, so the way back from a request opens the same one. */
export function useQueueList(): QueueList {
  const search: Record<string, unknown> = useSearch({ strict: false });
  return QUEUE_LISTS.find((list) => list === search['list']) ?? 'waiting';
}

/** The term once typing rests: a name is asked for in a body, and not at each letter. */
function useRested(term: string): string {
  const [rested, setRested] = useState(term);
  useEffect(() => {
    const timer = setTimeout(() => {
      setRested(term);
    }, 300);
    return () => {
      clearTimeout(timer);
    };
  }, [term]);
  return rested;
}

function Items({ list, term }: { list: QueueList; term: string }) {
  const text = useVerificationText();
  const read = useQueue(list, term);
  if (read.isError && !read.data) return <Failed retry={() => void read.refetch()} />;
  if (!read.data) return <Loading />;
  const items = read.data.pages.flatMap((page) => page.items);
  const foot = FOOT[list];
  const searched = isSearch(term);
  return (
    <>
      <Card className="p-(--shifa-card-padding)">
        {items.length === 0 ? (
          <EmptyState
            icon={searched ? 'magnifying-glass' : 'check-circle'}
            headingLevel={2}
            title={text(searched ? 'queueFoundNone' : EMPTY[list])}
            description={text(searched ? 'queueFoundNoneText' : 'queueEmptyText')}
          />
        ) : (
          <ul
            aria-label={text('queueLists')}
            className="m-0 flex list-none flex-col divide-y divide-border-default rounded-control border border-border-default p-0"
          >
            {items.map((item) => (
              <Row key={`${item.kind}:${item.id}`} item={item} list={list} />
            ))}
          </ul>
        )}
      </Card>
      {read.hasNextPage && (
        <div>
          <Button loading={read.isFetchingNextPage} onClick={() => void read.fetchNextPage()}>
            {text('queueMore')}
          </Button>
        </div>
      )}
      {foot !== undefined && items.length > 0 && (
        <p className="m-0 text-caption leading-body text-text-muted">{text(foot)}</p>
      )}
    </>
  );
}

function Tabs({ list }: { list: QueueList }) {
  const text = useVerificationText();
  // The same read as the open list: its counts are of every list.
  const counts = useQueue(list, '').data?.pages[0]?.counts;
  return (
    <ChipNav
      label={text('queueLists')}
      pages={QUEUE_LISTS.map((one) => ({
        to: '/verification',
        search: one === 'waiting' ? {} : { list: one },
        label:
          one !== 'all' && counts === undefined
            ? text(TAB[one], { count: '…' })
            : text(TAB[one], { count: counts?.[one] ?? 0 }),
        current: one === list,
      }))}
    />
  );
}

export function VerificationQueuePage() {
  const text = useVerificationText();
  const list = useQueueList();
  const [typed, setTyped] = useState('');
  const term = useRested(typed);
  let search: ReactNode = null;
  if (list === 'all')
    search = (
      <div className="max-w-(--shifa-width-100)">
        <Input
          type="search"
          startIcon="magnifying-glass"
          label={text('queueSearch')}
          value={typed}
          hint={typed.trim() !== '' && !isSearch(typed) ? text('queueShort') : undefined}
          onValueChange={setTyped}
        />
      </div>
    );
  return (
    <AdminFrame title={text('queueTitle')} description={text('queueText')}>
      <Tabs list={list} />
      {search}
      <Items key={list} list={list} term={list === 'all' ? term : ''} />
    </AdminFrame>
  );
}
