// «القوائم السريرية» at `/clinical-lists` of admin web (slice A-07-15; drawing `A07ClinicalLists`,
// approved 2026-12-16; spec A-07 criteria 60, 61; gaps 29, 30): a tab a list with what clinics have of
// it now, its versions newest first with their review and last enabling, what changed, «تصفّح»,
// and the writes: review, enable for every clinic, hide. Nothing here names a patient or a clinic.

import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import {
  Badge,
  Button,
  Callout,
  EmptyState,
  type IconName,
  SkeletonGroup,
  SkeletonText,
  Tab,
  TabList,
  TabPanel,
  Tabs,
} from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { fullDate } from '../../appointments/time.ts';
import { Panel } from '../../clinical/panel.tsx';
import { type SetupText, useSetupText } from '../../clinical/setup/text.ts';
import { dateOn } from '../../clinical/text.ts';
import { AdminFrame } from '../admin-frame.tsx';
import {
  type ClinicalList,
  LIST_KEYS,
  LIST_WORDS,
  type ListKey,
  type ListVersion,
  type ListVersions,
  listsKey,
  useClinicalLists,
  useListVersions,
} from './data.ts';
import { EnableDialog, HideDialog, ReviewDialog } from './dialogs.tsx';
import { BrowseDrawer, DiffPanel } from './items.tsx';

const inUse = (list: ClinicalList) => list.live !== null && !list.hidden;

/** What clinics have now. */
function LiveBadge({ list }: { list: ClinicalList }) {
  const text = useSetupText();
  if (inUse(list))
    return (
      <Badge tone="success" icon="check-circle">
        {text('listLive', { version: list.live })}
      </Badge>
    );
  return (
    <Badge tone="neutral" icon="eye-slash">
      {text(list.hidden ? 'listHidden' : 'listNever')}
    </Badge>
  );
}

function stateOf(
  { state }: ListVersion,
  list: ClinicalList,
): {
  word: Parameters<SetupText>[0];
  tone: 'warning' | 'success' | 'info' | 'neutral';
  icon: IconName;
} {
  if (state === 'pending_review') return { word: 'statePending', tone: 'warning', icon: 'clock' };
  if (state === 'reviewed') return { word: 'stateReviewed', tone: 'info', icon: 'check' };
  if (state === 'previous') return { word: 'statePrevious', tone: 'neutral', icon: 'archive' };
  return list.hidden
    ? { word: 'stateLiveHidden', tone: 'neutral', icon: 'eye-slash' }
    : { word: 'stateLive', tone: 'success', icon: 'check-circle' };
}

/** What a version is compared with: the live one when it is older, else the one before it. */
function comparedWith({ list, versions }: ListVersions, version: string): string | null {
  const at = versions.findIndex((v) => v.version === version);
  const live = versions.findIndex((v) => v.version === list.live);
  return live > at ? list.live : (versions[at + 1]?.version ?? null);
}

type Open =
  | { kind: 'review' | 'browse'; version: string }
  | { kind: 'enable'; version: ListVersion }
  | { kind: 'hide' }
  | null;

function VersionRow({
  version,
  read,
  compared,
  diffOpen,
  onDiff,
  onOpen,
}: {
  version: ListVersion;
  read: ListVersions;
  compared: string | null;
  diffOpen: boolean;
  onDiff: () => void;
  onOpen: (open: Open) => void;
}) {
  const text = useSetupText();
  const { version: name, count, source, codeSystem, review, enabled } = version;
  const { list } = read;
  const look = stateOf(version, list);
  const origin =
    source === 'common_references'
      ? text('sourceReferences')
      : codeSystem === null
        ? text('sourceNames')
        : text('sourceNamesOver', { system: codeSystem });
  return (
    <li
      data-testid={`version-${name}`}
      className="flex flex-wrap items-start gap-3 border-t border-border-default py-4 first:border-t-0"
    >
      <div className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-col gap-1">
        <span className="flex flex-wrap items-center gap-2 text-data leading-body">
          <bdi dir="ltr" className="font-mono font-semibold">
            {name}
          </bdi>
          <span>{text(LIST_WORDS[list.key].count, { count })}</span>
          <Badge size="sm" tone={look.tone} icon={look.icon}>
            {text(look.word)}
          </Badge>
        </span>
        <span className="text-caption leading-body text-text-muted">{origin}</span>
        <span className="text-caption leading-body text-text-muted">
          {review === null
            ? text('reviewNone')
            : text('reviewBy', { name: review.reviewerName, date: fullDate(review.reviewedOn) })}
        </span>
        {review?.note && (
          <span className="text-caption leading-body text-text-muted">{review.note}</span>
        )}
        {enabled !== null && (
          <span className="text-caption leading-body text-text-muted">
            {text('enabledBy', {
              name: enabled.byName,
              date: dateOn(enabled.at, DEFAULT_TIME_ZONE),
              reason: enabled.reason,
            })}
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {compared !== null && (
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={diffOpen}
            aria-label={text('diffOf', { version: name })}
            onClick={onDiff}
          >
            {text('diff')}
          </Button>
        )}
        {review === null && (
          <Button
            variant="secondary"
            size="sm"
            startIcon="pencil"
            aria-label={text('reviewOf', { version: name })}
            onClick={() => {
              onOpen({ kind: 'review', version: name });
            }}
          >
            {text('review')}
          </Button>
        )}
        {review !== null && (version.state !== 'live' || list.hidden) && (
          <Button
            variant="primary"
            size="sm"
            startIcon="check"
            aria-label={text('enableOf', { version: name })}
            onClick={() => {
              onOpen({ kind: 'enable', version });
            }}
          >
            {text('enable')}
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          startIcon="eye"
          aria-label={text('browseOf', { version: name })}
          onClick={() => {
            onOpen({ kind: 'browse', version: name });
          }}
        >
          {text('browse')}
        </Button>
      </div>
    </li>
  );
}

function ListBody({ read, reload }: { read: ListVersions; reload: () => void }) {
  const text = useSetupText();
  const [open, setOpen] = useState<Open>(null);
  const [diff, setDiff] = useState<string | null>(null);
  const { list, versions } = read;
  const words = LIST_WORDS[list.key];
  const from = diff === null ? null : comparedWith(read, diff);
  const close = () => {
    setOpen(null);
  };
  const done = () => {
    close();
    reload();
  };
  // The first vital ranges are in force without an enabling, so maybe without a review (OD-247).
  const unreviewed = inUse(list) && versions.find((v) => v.version === list.live)?.review === null;
  return (
    <>
      <Panel
        data-testid="list-state"
        title={text(words.title)}
        caption={text(words.text)}
        action={
          <span className="flex flex-wrap items-center gap-2">
            <LiveBadge list={list} />
            {inUse(list) && (
              <Button
                variant="secondary"
                size="sm"
                startIcon="eye-slash"
                onClick={() => {
                  setOpen({ kind: 'hide' });
                }}
              >
                {text('hideList')}
              </Button>
            )}
          </span>
        }
      >
        {unreviewed ? (
          <Callout tone="warning">{text('listUnreviewed', { version: list.live })}</Callout>
        ) : (
          !inUse(list) && (
            <Callout tone="info" title={text('listHiddenTitle')}>
              {versions.some((v) => v.review !== null)
                ? `${text(words.hidden)} ${text('listHiddenReady')}`
                : text(words.hidden)}
            </Callout>
          )
        )}
      </Panel>
      <Panel data-testid="list-versions" title={text('versions')} caption={text('versionsText')}>
        <ul className="m-0 flex list-none flex-col p-0">
          {versions.map((version) => (
            <VersionRow
              key={version.version}
              version={version}
              read={read}
              compared={comparedWith(read, version.version)}
              diffOpen={diff === version.version}
              onDiff={() => {
                setDiff((held) => (held === version.version ? null : version.version));
              }}
              onOpen={(next) => {
                setOpen(next);
                // The dialog says what is live now, not when this page was opened.
                if (next?.kind === 'enable') reload();
              }}
            />
          ))}
        </ul>
        {diff !== null && from !== null && <DiffPanel list={list.key} version={diff} from={from} />}
      </Panel>
      {open?.kind === 'review' && (
        <ReviewDialog list={list.key} version={open.version} onDone={done} onClose={close} />
      )}
      {open?.kind === 'enable' && (
        <EnableDialog state={list} version={open.version} onDone={done} onClose={close} />
      )}
      {open?.kind === 'hide' && (
        <HideDialog list={list.key} unreviewed={unreviewed} onDone={done} onClose={close} />
      )}
      {open?.kind === 'browse' && (
        <BrowseDrawer list={list.key} version={open.version} onClose={close} />
      )}
    </>
  );
}

const CARD = 'rounded-surface border border-border-default bg-bg-surface p-(--shifa-card-padding)';

function OneList({ list, reload }: { list: ListKey; reload: () => void }) {
  const text = useSetupText();
  const read = useListVersions(list);
  let body: ReactNode;
  if (read.data)
    body = (
      <>
        {read.isRefetchError && (
          <Callout
            tone="danger"
            action={
              <Button variant="secondary" size="sm" onClick={reload}>
                {text('retry')}
              </Button>
            }
          >
            {text('refreshFailed')}
          </Callout>
        )}
        <ListBody read={read.data} reload={reload} />
      </>
    );
  else if (read.isError)
    body = (
      <div className={CARD}>
        <EmptyState
          icon="warning"
          headingLevel={2}
          title={text('listsFailedTitle')}
          description={text('failedText')}
          actions={
            <Button variant="primary" onClick={reload}>
              {text('retry')}
            </Button>
          }
        />
      </div>
    );
  else
    body = (
      <div className={CARD}>
        <SkeletonGroup label={text('listsLoading')}>
          <SkeletonText lines={6} />
        </SkeletonGroup>
      </div>
    );
  return body;
}

export function ClinicalListsPage() {
  const text = useSetupText();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<ListKey>('diagnoses');
  const lists = useClinicalLists().data;
  const reload = () => void queryClient.invalidateQueries({ queryKey: listsKey });
  return (
    <AdminFrame title={text('listsTitle')} description={text('listsText')}>
      <Tabs
        value={tab}
        onValueChange={(next) => {
          setTab(next as ListKey);
        }}
      >
        <TabList aria-label={text('listsTabs')}>
          {LIST_KEYS.map((key) => {
            const list = lists?.find((l) => l.key === key);
            return (
              <Tab key={key} value={key} className="max-sm:px-2 max-sm:text-data">
                {text(LIST_WORDS[key].tab)}
                {/* On a phone the four names need the room; the card below says the same. */}
                {list !== undefined && inUse(list) && (
                  <span className="hidden sm:inline-flex">
                    <Badge size="sm" tone="success">
                      {text('listLive', { version: list.live })}
                    </Badge>
                  </span>
                )}
              </Tab>
            );
          })}
        </TabList>
        <TabPanel value={tab} className="flex flex-col gap-5 pt-2">
          <OneList key={tab} list={tab} reload={reload} />
        </TabPanel>
      </Tabs>
    </AdminFrame>
  );
}
