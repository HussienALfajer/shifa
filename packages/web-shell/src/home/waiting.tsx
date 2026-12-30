// «ينتظرك» (slice A-13-03; spec A-13 criteria 7 to 9, 24, 28; drawing `A13Home`): what waits for the
// member, each with how many and since when. In «كل الفروع» an item is opened in a branch it waits in,
// and one that waits in several opens in place and names them.
import {
  Card,
  SkeletonGroup,
  SkeletonText,
  WaitingList,
  type WaitingListItem,
  type WaitingListPlace,
  WaitingNote,
} from '@shifa/ui';
import type { SessionView } from '../session.ts';
import type { Home, WaitingKey, WaitingRow } from './data.ts';
import { type Going, hrefOf, pageOf } from './go.ts';
import { ageOf, type HomeText, ITEM, takenBackOn, useHomeText } from './words.ts';

export interface WaitingProps {
  home: Home;
  session: SessionView;
  going: Going;
  /** The clinic has one branch: no branch is named. */
  solo: boolean;
  /** «كل الفروع» of a member who may switch: an item is opened in its branch. */
  spread: boolean;
  nameOf: (branchId: string) => string;
}

const WHOLE: ReadonlySet<WaitingKey> = new Set(['statements', 'late_visits']);

function rowOf(
  text: HomeText,
  item: WaitingRow,
  { home, session, going, solo, spread, nameOf }: WaitingProps,
  since = ageOf(text, item, home),
): WaitingListItem {
  const rest = item.count - item.branches.reduce((sum, b) => sum + b.count, 0);
  const target = pageOf(item.key, session, rest > 0);
  const direct = {
    // A new tab would open it on the filters last kept: with something to set first, it is a button.
    ...(target.before === undefined ? { href: hrefOf(target) } : {}),
    onOpen: () => {
      going.open(target);
    },
  };
  const inBranch = (branchId: string) => () => {
    going.change(branchId, target);
  };
  const [first] = item.branches;
  const only = spread && item.branches.length === 1 && rest === 0 ? first : undefined;
  const many = spread && first !== undefined && only === undefined;
  const place = only
    ? nameOf(only.branchId)
    : WHOLE.has(item.key) && !solo
      ? text('wholeClinic')
      : undefined;
  const detail = [place, since].filter((part) => part !== undefined).join(' · ');
  const places: WaitingListPlace[] = many
    ? [
        ...item.branches.map(({ branchId, count }) => ({
          key: branchId,
          name: nameOf(branchId),
          count: String(count),
          onOpen: inBranch(branchId),
        })),
        ...(rest > 0
          ? [
              {
                key: 'rest',
                name: text(item.key === 'rates_stale' ? 'wholeClinic' : 'archivedBranches'),
                count: String(rest),
                ...direct,
              },
            ]
          : []),
      ]
    : [];
  return {
    key: item.key,
    icon: ITEM[item.key].icon,
    name: text(ITEM[item.key].name),
    ...(detail === '' ? {} : { detail }),
    ...(item.key === 'own_drawer' ? {} : { count: String(item.count) }),
    ...(many ? { places } : only ? { onOpen: inBranch(only.branchId) } : direct),
  };
}

export function Waiting(props: WaitingProps) {
  const text = useHomeText();
  const { home } = props;
  const { waiting, planAnswers } = home;
  if (waiting.length === 0 && planAnswers === null) {
    // How many answers wait is not known: that is said beside, and nothing is not.
    return home.failed.includes('plan_answers') ? null : (
      <WaitingNote icon="check-circle">{text('nothingWaits')}</WaitingNote>
    );
  }
  const items = waiting.map((item) => rowOf(text, item, props));
  if (planAnswers !== null) {
    const { count, oldestAt, branches, nextBooked } = planAnswers;
    items.unshift(
      rowOf(
        text,
        { key: 'plan_answers', count, oldestAt, branches, parts: null },
        props,
        nextBooked === null ? undefined : takenBackOn(text, nextBooked, home),
      ),
    );
  }
  return <WaitingList aria-label={text('waiting')} items={items} />;
}

export function WaitingSkeleton() {
  const text = useHomeText();
  return (
    <Card className="p-4">
      <SkeletonGroup label={text('loadingWaiting')}>
        <SkeletonText lines={5} />
      </SkeletonGroup>
    </Card>
  );
}
