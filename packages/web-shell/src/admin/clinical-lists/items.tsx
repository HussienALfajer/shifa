// What a version holds (slice A-07-15; `A07ClinicalLists`): one item of any list as a line, «تصفّح»
// in a drawer by page of fifty, and «ما تغيّر» against another version under the versions
// (improvement 24).
import {
  Badge,
  Button,
  Callout,
  Drawer,
  DrawerContent,
  EmptyState,
  SkeletonGroup,
  SkeletonText,
} from '@shifa/ui';
import type { ReactNode } from 'react';
import { useSetupText } from '../../clinical/setup/text.ts';
import { SECTION_WORD, useClinicalText } from '../../clinical/text.ts';
import {
  itemWords,
  LIST_WORDS,
  type ListItem,
  type ListKey,
  useListDiff,
  useListItems,
} from './data.ts';

/** A phrase's code names its section; the other lists' codes are read as they are. */
function useDetail() {
  const text = useSetupText();
  const clinical = useClinicalText();
  return (item: ListItem) => {
    const { title, detail } = itemWords(text, item);
    const section = SECTION_WORD[item.code.split(':')[0] ?? ''];
    return { title, detail: section === undefined ? detail : clinical(section) };
  };
}

function ItemRow({ item, before }: { item: ListItem; before?: ListItem }) {
  const text = useSetupText();
  const words = useDetail();
  const { title, detail } = words(item);
  const was = before === undefined ? null : words(before);
  // Every part that differs: the name, the English name or range, and whether it has a side.
  const old =
    before === undefined || was === null
      ? null
      : [
          was.title === title ? null : was.title,
          was.detail === detail ? null : was.detail,
          before.lateral === item.lateral
            ? null
            : text(before.lateral === true ? 'browseLateral' : 'browseNotLateral'),
        ]
          .filter((part) => part !== null)
          .join(' · ');
  return (
    <li className="flex flex-col gap-0.5 border-t border-border-default py-2 first:border-t-0">
      <span className="flex flex-wrap items-center gap-2 text-data leading-body">
        <span className="font-medium">{title}</span>
        {item.lateral === true && <Badge size="sm">{text('browseLateral')}</Badge>}
      </span>
      <span className="flex flex-wrap gap-x-3 text-caption leading-body text-text-muted">
        {detail !== null && <bdi>{detail}</bdi>}
        <bdi dir="ltr" className="font-mono">
          {item.code}
        </bdi>
        {old !== null && old !== '' && <span>{text('diffWas', { before: old })}</span>}
      </span>
    </li>
  );
}

const LIST = 'm-0 flex list-none flex-col p-0';

function BrowseBody({ list, version }: { list: ListKey; version: string }) {
  const text = useSetupText();
  const read = useListItems(list, version);
  if (read.isPending)
    return (
      <SkeletonGroup label={text('browseLoading')}>
        <SkeletonText lines={8} />
      </SkeletonGroup>
    );
  if (read.data === undefined)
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
  return (
    <>
      <ul className={LIST}>
        {read.data.pages
          .flatMap((page) => page.items)
          .map((item) => (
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
        <BrowseBody list={list} version={version} />
      </DrawerContent>
    </Drawer>
  );
}

/** The most lines of one kind of change before the rest is a number. */
const SHOWN = 10;

function Group({
  title,
  count,
  note,
  children,
}: {
  title: string;
  count: number;
  note?: string;
  children: ReactNode[];
}) {
  const text = useSetupText();
  if (count === 0) return null;
  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-1">
      <h4 className="m-0 flex items-baseline gap-2 text-data leading-body font-semibold">
        {title}
        <b className="tabular-nums">{count}</b>
      </h4>
      {note !== undefined && (
        <p className="m-0 text-caption leading-body text-text-muted">{note}</p>
      )}
      <ul className={LIST}>{children.slice(0, SHOWN)}</ul>
      {children.length > SHOWN && (
        <span className="text-caption leading-body text-text-muted">
          {text('diffMore', { count: children.length - SHOWN })}
        </span>
      )}
    </section>
  );
}

export function DiffPanel({
  list,
  version,
  from,
}: {
  list: ListKey;
  version: string;
  from: string;
}) {
  const text = useSetupText();
  const read = useListDiff(list, version, from);
  let body: ReactNode;
  if (read.data) {
    const { added, renamed, removed, counts } = read.data;
    body =
      counts.added + counts.renamed + counts.removed === 0 ? (
        <p className="m-0 text-data leading-body">{text('diffNothing')}</p>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <Group title={text('diffAdded')} count={counts.added}>
            {added.map((item) => (
              <ItemRow key={item.code} item={item} />
            ))}
          </Group>
          <Group title={text('diffRenamed')} count={counts.renamed}>
            {renamed.map(({ code, before, after }) => (
              <ItemRow key={code} item={after} before={before} />
            ))}
          </Group>
          <Group title={text('diffRemoved')} count={counts.removed} note={text('diffRemovedNote')}>
            {removed.map((item) => (
              <ItemRow key={item.code} item={item} />
            ))}
          </Group>
        </div>
      );
  } else if (read.isError)
    body = (
      <Callout
        tone="danger"
        title={text('diffFailed')}
        action={
          <Button variant="secondary" size="sm" onClick={() => void read.refetch()}>
            {text('retry')}
          </Button>
        }
      >
        {text('failedText')}
      </Callout>
    );
  else
    body = (
      <SkeletonGroup label={text('diffLoading')}>
        <SkeletonText lines={3} />
      </SkeletonGroup>
    );
  return (
    <div
      data-testid="diff"
      className="flex flex-col gap-3 rounded-input bg-bg-surface-raised px-4 py-3"
    >
      <h3 className="m-0 text-data leading-body font-semibold">
        {text('diffTitle', { from, to: version })}
      </h3>
      {body}
    </div>
  );
}
