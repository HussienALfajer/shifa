// «القوائم السريرية» at `/clinical-lists` of admin web (slices A-07-15, A-08-08; drawings
// `A07ClinicalLists`, approved 2026-12-16, and `A08ClinicalLists`, 2026-12-23; spec A-07 criteria 60,
// 61, spec A-08 criteria 2, 57, 58): a tab a list with what clinics have of it now, its versions
// newest first with their review and last enabling, what changed, «تصفّح», and the writes: review,
// enable for every clinic, hide. The prescription templates wait for the drugs, whose names they
// use. Nothing here names a patient or a clinic.
import {
  Badge,
  Button,
  Callout,
  EmptyState,
  SkeletonGroup,
  SkeletonText,
  Tab,
  TabList,
  TabPanel,
  Tabs,
} from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { Panel } from '../../clinical/panel.tsx';
import { useSetupText } from '../../clinical/setup/text.ts';
import { AdminFrame } from '../admin-frame.tsx';
import { BrowseDrawer } from './browse.tsx';
import {
  type ClinicalList,
  inUse,
  LIST_KEYS,
  LIST_WORDS,
  type ListKey,
  type ListVersions,
  listsKey,
  useClinicalLists,
  useListVersions,
  waitedFor,
} from './data.ts';
import { EnableDialog, HideDialog, ReviewDialog } from './dialogs.tsx';
import { DiffPanel } from './items.tsx';
import { type Open, VersionRow } from './version-row.tsx';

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

/** What a version is compared with: the live one when it is older, else the one before it. */
function comparedWith({ list, versions }: ListVersions, version: string): string | null {
  const at = versions.findIndex((v) => v.version === version);
  const live = versions.findIndex((v) => v.version === list.live);
  return live > at ? list.live : (versions[at + 1]?.version ?? null);
}

function ListBody({
  read,
  lists,
  reload,
}: {
  read: ListVersions;
  /** What clinics have of every list; undefined until it is known. */
  lists: readonly ClinicalList[] | undefined;
  reload: () => void;
}) {
  const text = useSetupText();
  const [open, setOpen] = useState<Open>(null);
  const [diff, setDiff] = useState<string | null>(null);
  const { list, versions } = read;
  const words = LIST_WORDS[list.key];
  const from = diff === null ? null : comparedWith(read, diff);
  const live = (key: ListKey) => lists?.some((l) => l.key === key && inUse(l)) === true;
  const needsDrugs = list.key === 'rx_templates' && lists !== undefined && !live('drugs');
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
        {needsDrugs && (
          <Callout tone="warning" title={text('needsDrugsTitle')}>
            {text('needsDrugsText')}
          </Callout>
        )}
        {unreviewed ? (
          <Callout tone="warning">{text('listUnreviewed', { version: list.live })}</Callout>
        ) : (
          !inUse(list) && (
            <Callout tone="info" title={text('listHiddenTitle')}>
              {!needsDrugs && versions.some((v) => v.review !== null)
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
              blocked={needsDrugs}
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
        <ReviewDialog
          list={list.key}
          version={open.version.version}
          as={
            open.profession && {
              profession: open.profession,
              isLast: waitedFor(list.key, open.version).length === 1,
              opens: !list.hidden,
            }
          }
          onDone={done}
          onClose={close}
        />
      )}
      {open?.kind === 'enable' && (
        <EnableDialog state={list} version={open.version} onDone={done} onClose={close} />
      )}
      {open?.kind === 'hide' && (
        <HideDialog
          list={list.key}
          unreviewed={unreviewed}
          also={list.key === 'drugs' && live('rx_templates')}
          onDone={done}
          onClose={close}
        />
      )}
      {open?.kind === 'browse' && (
        <BrowseDrawer list={list.key} version={open.version} onClose={close} />
      )}
    </>
  );
}

const CARD = 'rounded-surface border border-border-default bg-bg-surface p-(--shifa-card-padding)';

function OneList({
  list,
  lists,
  reload,
}: {
  list: ListKey;
  lists: readonly ClinicalList[] | undefined;
  reload: () => void;
}) {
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
        <ListBody read={read.data} lists={lists} reload={reload} />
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
                {/* On a phone the names need the room; the card below says the same. */}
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
          <OneList key={tab} list={tab} lists={lists} reload={reload} />
        </TabPanel>
      </Tabs>
    </AdminFrame>
  );
}
