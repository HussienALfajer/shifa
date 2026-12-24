// «تصفّح» (slices A-07-15, A-08-08; `A07ClinicalLists`, `A08ClinicalLists`, improvement 19): a
// version's items in a drawer by page of fifty. The lists of A-08 are searched by any name; the
// drugs also by group and by the special-prescription mark. A published version never changes.
import {
  Button,
  Checkbox,
  Drawer,
  DrawerContent,
  EmptyState,
  Input,
  Select,
  SkeletonGroup,
  SkeletonText,
} from '@shifa/ui';
import type { UseInfiniteQueryResult } from '@tanstack/react-query';
import { type ReactNode, useEffect, useState } from 'react';
import { useSetupText } from '../../clinical/setup/text.ts';
import {
  type ItemSearch,
  LIST_WORDS,
  type ListItem,
  type ListKey,
  useListItems,
  useListSearch,
} from './data.ts';
import { ItemRow } from './items.tsx';

type Read = UseInfiniteQueryResult<{ pages: readonly { items: readonly ListItem[] }[] }>;

function Items({ read, none }: { read: Read; none?: ReactNode }) {
  const text = useSetupText();
  if (read.isPending)
    return (
      <SkeletonGroup label={text('browseLoading')}>
        <SkeletonText lines={8} />
      </SkeletonGroup>
    );
  if (read.data === undefined || (read.isError && !read.isFetchNextPageError))
    return (
      <EmptyState
        icon="warning"
        headingLevel={3}
        title={text('browseFailed')}
        description={text('failedText')}
        actions={
          <Button variant="primary" onClick={() => void read.refetch()}>
            {text('retry')}
          </Button>
        }
      />
    );
  const items = read.data.pages.flatMap((page) => page.items);
  return (
    <>
      {items.length === 0 && none}
      <ul className="m-0 flex list-none flex-col p-0">
        {items.map((item) => (
          <ItemRow key={item.code} item={item} />
        ))}
      </ul>
      {read.isFetchNextPageError && (
        <p role="alert" className="m-0 text-caption leading-body text-status-danger-fg">
          {text('browseFailed')}
        </p>
      )}
      {read.hasNextPage && (
        <Button
          variant="secondary"
          className="self-start"
          loading={read.isFetchingNextPage}
          onClick={() => void read.fetchNextPage()}
        >
          {text('browseMore')}
        </Button>
      )}
    </>
  );
}

function AllItems({ list, version }: { list: ListKey; version: string }) {
  return <Items read={useListItems(list, version)} />;
}

/** How long after the last letter the server is asked. */
const TYPING_MS = 250;
const ALL = 'all';

function FoundItems({ list, version }: { list: ListKey; version: string }) {
  const text = useSetupText();
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState<ItemSearch>({ query: '', group: null, special: false });
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch((held) => ({ ...held, query: typed.trim() }));
    }, TYPING_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [typed]);
  const read = useListSearch(list, version, search);
  const groups = read.data?.pages[0]?.groups ?? [];
  return (
    <>
      <div className="flex flex-col gap-3">
        <Input
          type="search"
          startIcon="magnifying-glass"
          label={text('browseSearch')}
          maxLength={100}
          dir="auto"
          value={typed}
          onValueChange={setTyped}
        />
        {list === 'drugs' && (
          <>
            <Select
              label={text('browseGroup')}
              value={search.group ?? ALL}
              items={[
                { value: ALL, label: text('browseAllGroups') },
                ...groups.map(({ key, nameAr, count }) => ({
                  value: key,
                  label: text('browseGroupItem', { name: nameAr, count: String(count) }),
                })),
              ]}
              onValueChange={(group) => {
                setSearch((held) => ({ ...held, group: group === ALL ? null : group }));
              }}
            />
            <Checkbox
              checked={search.special}
              onCheckedChange={(special) => {
                setSearch((held) => ({ ...held, special }));
              }}
            >
              {text('browseSpecial')}
            </Checkbox>
          </>
        )}
        {read.data !== undefined && (
          <span role="status" className="text-caption leading-body text-text-muted">
            {text(LIST_WORDS[list].count, { count: read.data.pages[0]?.count ?? 0 })}
          </span>
        )}
      </div>
      <Items
        read={read}
        none={<p className="m-0 text-data leading-body text-text-muted">{text('browseNone')}</p>}
      />
    </>
  );
}

const SEARCHED: ReadonlySet<ListKey> = new Set(['drugs', 'rx_templates', 'report_wording']);

export function BrowseDrawer({
  list,
  version,
  onClose,
}: {
  list: ListKey;
  version: string;
  onClose: () => void;
}) {
  const text = useSetupText();
  const Body = SEARCHED.has(list) ? FoundItems : AllItems;
  return (
    <Drawer
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DrawerContent
        title={text('browseTitle', { list: text(LIST_WORDS[list].title), version })}
        closeLabel={text('close')}
        data-testid="browse"
      >
        <Body list={list} version={version} />
      </DrawerContent>
    </Drawer>
  );
}
