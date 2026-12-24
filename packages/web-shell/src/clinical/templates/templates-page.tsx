// «قوالبي وباقاتي» at `/account/templates` (slice A-08-07; drawing `A08Templates`; spec A-08 criteria
// 17, 45): a doctor's favourite drugs with their usual doses, prescription templates and plan bundles,
// those the colleagues share and Shifa's own, for this clinic. Only a doctor who writes notes has it.
import type { TemplatesKey } from '@shifa/i18n';
import { Button, Callout, CountBadge, Tab, TabList, TabPanel, Tabs } from '@shifa/ui';
import type { UseQueryResult } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { AppFrame } from '../../account/app-frame.tsx';
import { useSignedIn } from '../../account/data.ts';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { Crumbs } from '../crumbs.tsx';
import { writesNotes } from '../data.ts';
import { useDrugStart, useRxTemplates } from '../prescription/data.ts';
import { useClinicalText } from '../text.ts';
import { Whole } from '../whole.tsx';
import { usePlanBundles, usePlatformTemplates } from './data.ts';
import { TemplateEditor } from './editor.tsx';
import { Favourites } from './favourites.tsx';
import { Bundles, type Own, Platform, Shared, Templates } from './lists.tsx';
import { type Editing, isGone } from './model.ts';
import { RemoveQuestion } from './remove-question.tsx';
import { Section } from './section.tsx';
import { useTemplateText } from './text.ts';

const SECTIONS = [
  ['favourites', 'sectionFavourites'],
  ['templates', 'sectionTemplates'],
  ['bundles', 'sectionBundles'],
  ['shared', 'sectionShared'],
  ['platform', 'sectionPlatform'],
] as const satisfies [string, TemplatesKey][];
type SectionId = (typeof SECTIONS)[number][0];

/** The list inside an answer, read as the answer is. */
const listOf = <A, T>(read: UseQueryResult<A>, pick: (answer: A) => T[]) => ({
  data: read.data === undefined ? undefined : pick(read.data),
  isError: read.isError,
  refetch: read.refetch as unknown as UseQueryResult<T[]>['refetch'],
});

export function TemplatesPage() {
  const text = useTemplateText();
  const clinical = useClinicalText();
  const session = useSignedIn();
  const mine = writesNotes(session);
  return (
    <AppFrame current="account" title="" description="">
      <Crumbs
        items={[
          <Link key="account" to="/account">
            {clinical('myAccount')}
          </Link>,
          text('title'),
        ]}
      />
      {session !== undefined &&
        (mine ? (
          <TemplatesBody tenantId={session.tenantId ?? ''} />
        ) : (
          <Whole
            icon="info"
            title={text('deniedTitle')}
            text={text('deniedText')}
            action={undefined}
          />
        ))}
    </AppFrame>
  );
}

function TemplatesBody({ tenantId }: { tenantId: string }) {
  const text = useTemplateText();
  const online = useOnline();
  const start = useDrugStart(tenantId, true);
  const templates = useRxTemplates(tenantId, true);
  const bundles = usePlanBundles(tenantId, 'mine', true);
  const shared = usePlanBundles(tenantId, 'shared', true);
  const platform = usePlatformTemplates(tenantId, true);
  const [open, setOpen] = useState<SectionId>('templates');
  const [editing, setEditing] = useState<Editing | null>(null);
  const [removing, setRemoving] = useState<Own | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const listed = editing === null;
  // On a phone the tabs run past the screen: the open one is brought into it.
  useEffect(() => {
    if (!listed) return;
    root.current
      ?.querySelector(
        `[role="tab"]:nth-of-type(${String(SECTIONS.findIndex(([id]) => id === open) + 1)})`,
      )
      ?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [open, listed]);

  const lists = {
    favourites: listOf(start, (a) => a.favourites),
    templates: listOf(templates, (a) => a.items),
    bundles: listOf(bundles, (a) => a.items),
    shared: listOf(shared, (a) => a.items),
    platform: listOf(platform, (a) => a.items),
  };
  const hidden = platform.data?.listState.state === 'hidden';
  // Those of another doctor have no limit of one's own.
  const limits = { template: templates.data?.limit, bundle: bundles.data?.limit };
  const fullOf = (kind: Editing['kind']) => {
    const [read, limit] =
      kind === 'template' ? [lists.templates, limits.template] : [lists.bundles, limits.bundle];
    return limit !== undefined && (read.data?.length ?? 0) >= limit;
  };
  const reread = async (kind: Editing['kind']) => {
    await (kind === 'template' ? templates.refetch() : bundles.refetch());
  };

  const newOf = (kind: Editing['kind']) => (
    <Button
      variant="primary"
      startIcon="plus"
      // The list says whether there is room.
      disabled={!online || fullOf(kind) || limits[kind] === undefined}
      onClick={() => {
        setEditing({ kind, from: 'new' });
      }}
    >
      {text(kind === 'template' ? 'templateNew' : 'bundleNew')}
    </Button>
  );
  const kind = open === 'templates' ? 'template' : open === 'bundles' ? 'bundle' : null;
  const limitCallout = (of: Editing['kind']): ReactNode =>
    fullOf(of) && (
      <Callout
        tone="warning"
        title={text(of === 'template' ? 'templateLimitTitle' : 'bundleLimitTitle', {
          limit: limits[of] ?? 0,
        })}
      >
        {text(of === 'template' ? 'templateLimitText' : 'bundleLimitText')}
      </Callout>
    );
  const review = (lists.templates.data ?? []).filter((t) => t.lines.some(isGone)).length;
  const tools = { online, onEdit: setEditing, onRemove: setRemoving };

  const panels: Record<SectionId, ReactNode> = {
    favourites: (
      <Section
        words={{
          title: 'sectionFavourites',
          text: 'sectionFavouritesText',
          emptyTitle: 'favouritesEmptyTitle',
          emptyText: 'favouritesEmptyText',
        }}
        read={lists.favourites}
      >
        {(items) => <Favourites tenantId={tenantId} items={items} online={online} />}
      </Section>
    ),
    templates: (
      <Section
        words={{
          title: 'sectionTemplates',
          text: 'sectionTemplatesText',
          emptyTitle: 'templatesEmptyTitle',
          emptyText: 'templatesEmptyText',
        }}
        read={lists.templates}
        sortable
        callouts={
          <>
            {limitCallout('template')}
            {review > 0 && (
              <Callout tone="warning" title={text('reviewTitle', { count: review })}>
                {text('reviewText')}
              </Callout>
            )}
          </>
        }
      >
        {(items, order) => <Templates {...tools} items={items} order={order} />}
      </Section>
    ),
    bundles: (
      <Section
        words={{
          title: 'sectionBundles',
          text: 'sectionBundlesText',
          emptyTitle: 'bundlesEmptyTitle',
          emptyText: 'bundlesEmptyText',
        }}
        read={lists.bundles}
        sortable
        callouts={limitCallout('bundle')}
      >
        {(items, order) => <Bundles {...tools} items={items} order={order} />}
      </Section>
    ),
    shared: (
      <Section
        words={{
          title: 'sectionShared',
          text: 'sectionSharedText',
          emptyTitle: 'sharedEmptyTitle',
          emptyText: 'sharedEmptyText',
        }}
        read={lists.shared}
        callouts={limitCallout('bundle')}
      >
        {(items) => (
          <Shared items={items} online={online && !fullOf('bundle')} onEdit={setEditing} />
        )}
      </Section>
    ),
    platform: hidden ? (
      <Callout tone="info" title={text('platformHiddenTitle')}>
        {text('platformHiddenText')}
      </Callout>
    ) : (
      <Section
        words={{
          title: 'sectionPlatform',
          text: 'sectionPlatformText',
          emptyTitle: 'platformEmptyTitle',
          emptyText: 'platformEmptyText',
        }}
        read={lists.platform}
        callouts={limitCallout('template')}
      >
        {(items) => (
          <Platform
            items={items}
            version={platform.data?.listState.version ?? null}
            online={online && !fullOf('template')}
            onEdit={setEditing}
          />
        )}
      </Section>
    ),
  };

  return (
    <div ref={root} data-testid="templates" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-col gap-1">
          <h1 className="m-0 text-heading-md leading-heading font-semibold">{text('title')}</h1>
          <p className="m-0 text-data leading-body text-text-muted">{text('subtitle')}</p>
        </div>
        {editing === null && kind !== null && newOf(kind)}
      </div>
      {!online && (
        <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
          {text('offlineText')}
        </Callout>
      )}
      {editing === null ? (
        <Tabs
          value={open}
          onValueChange={(value) => {
            setOpen(SECTIONS.find(([id]) => id === value)?.[0] ?? 'templates');
          }}
        >
          <TabList aria-label={text('sections')}>
            {SECTIONS.map(([id, word]) => {
              const count = lists[id].data?.length;
              return (
                <Tab key={id} value={id}>
                  {text(word)}
                  {count !== undefined && !(id === 'platform' && hidden) && (
                    <CountBadge
                      tone="neutral"
                      count={count}
                      label={text('sectionCount', { count })}
                    />
                  )}
                </Tab>
              );
            })}
          </TabList>
          {SECTIONS.map(([id]) => (
            <TabPanel key={id} value={id}>
              {panels[id]}
            </TabPanel>
          ))}
        </Tabs>
      ) : (
        <TemplateEditor
          editing={editing}
          limit={limits[editing.kind] ?? 0}
          start={start.data}
          online={online}
          onClose={() => {
            setEditing(null);
          }}
          onSaved={() => {
            // A copy is among one's own.
            setOpen(editing.kind === 'template' ? 'templates' : 'bundles');
            setEditing(null);
            void reread(editing.kind);
          }}
        />
      )}
      {removing !== null && (
        <RemoveQuestion
          own={removing}
          onDone={() => reread(removing.kind)}
          onClose={() => {
            setRemoving(null);
          }}
        />
      )}
    </div>
  );
}
