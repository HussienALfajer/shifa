// «الأسعار والخدمات» (slice A-06-10 checkpoint 3; drawing `A06PriceList`, approved 2026-12-11;
// spec A-06 criteria 7, 29; gaps 47–51; improvement 20): the price list searched by name or code
// (the words in the request body, never the address), filtered by state, a page at a time; a
// service opened beside it with its history, or a new one. For `billing.setup.manage`; support
// reads; offline shows the list as read and changes nothing; the accountant gets the denied
// page and reads nothing.
import {
  Button,
  Callout,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  Input,
  SegmentedControl,
  Skeleton,
  useToast,
} from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { typesKey, useTypes } from '../../scheduling/setup-data.ts';
import { BillingFrame, type BillingPlace } from '../frame.tsx';
import {
  type ServiceFilter,
  type ServiceSaved,
  servicesKey,
  useService,
  useServiceSearch,
} from '../setup-data.ts';
import { useBillingText } from '../text.ts';
import { ServiceForm } from './service-form.tsx';
import { ServiceTable } from './service-table.tsx';

export function BillingServicesPage() {
  const text = useBillingText();
  return (
    <BillingFrame
      tab="services"
      title={text('servicesTitle')}
      subtitle={(place) => (place.access.setup ? <Subtitle place={place} /> : place.clinicName)}
    >
      {(place) =>
        place.access.setup ? (
          <ServicesBody place={place} />
        ) : (
          <EmptyState
            icon="eye-slash"
            title={text('deniedServicesTitle')}
            description={text('deniedServicesText')}
          />
        )
      }
    </BillingFrame>
  );
}

function Subtitle({ place }: { place: BillingPlace }) {
  const text = useBillingText();
  const all = useServiceSearch(place.tenantId, { text: '', active: 'all' });
  const total = all.data?.pages[0]?.total;
  return total === undefined
    ? place.clinicName
    : text('servicesSubtitle', { clinic: place.clinicName, count: total });
}

/** What the form shows: nothing, a new service, or one service by id. */
type Opened = null | { kind: 'new' } | { kind: 'one'; id: string };

function ServicesBody({ place }: { place: BillingPlace }) {
  const text = useBillingText();
  const toast = useToast();
  const online = useOnline();
  const queryClient = useQueryClient();
  const [typed, setTyped] = useState('');
  const [term, setTerm] = useState('');
  const [filter, setFilter] = useState<ServiceFilter>('all');
  const [opened, setOpened] = useState<Opened>(null);
  useEffect(() => {
    const timer = setTimeout(() => {
      setTerm(typed);
    }, 250);
    return () => {
      clearTimeout(timer);
    };
  }, [typed]);
  const list = useServiceSearch(place.tenantId, { text: term, active: filter });
  const types = useTypes(place.tenantId, false);
  const one = useService(place.tenantId, opened?.kind === 'one' ? opened.id : null);
  const readOnly = place.access.support || !online;
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];
  const branchName = (id: string) => place.branches.find((b) => b.id === id)?.name ?? '';
  const typeItems = (types.data?.items ?? []).map((t) => ({ value: t.id, label: t.name }));
  const typeName = (id: string) => typeItems.find((t) => t.value === id)?.label ?? null;

  const saved = (s: ServiceSaved, added: boolean) => {
    toast.show({
      type: 'success',
      title: text(added ? 'serviceAdded' : 'serviceSaved'),
      ...(s.moved.length > 0 ? { description: text('typesMoved', { count: s.moved.length }) } : {}),
    });
    void queryClient.invalidateQueries({ queryKey: servicesKey(place.tenantId) });
    void queryClient.invalidateQueries({ queryKey: typesKey(place.tenantId) });
    setOpened({ kind: 'one', id: s.id });
  };

  const tools = (
    <div className="flex flex-wrap items-end gap-4">
      <Input
        className="w-(--shifa-width-60)"
        label={text('search')}
        hint={text('searchHint')}
        value={typed}
        onValueChange={setTyped}
      />
      <SegmentedControl
        aria-label={text('filterState')}
        items={[
          { value: 'all', label: text('filterAll') },
          { value: 'true', label: text('filterActive') },
          { value: 'false', label: text('filterInactive') },
        ]}
        value={filter}
        onValueChange={(v) => {
          setFilter(v as ServiceFilter);
        }}
      />
      {!readOnly && (
        <Button
          startIcon="plus"
          onClick={() => {
            setOpened({ kind: 'new' });
          }}
        >
          {text('newService')}
        </Button>
      )}
    </div>
  );

  let body;
  if (list.isPending) {
    body = (
      <div aria-busy="true" aria-label={text('loadingServices')} className="flex flex-col gap-3">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  } else if (list.isError) {
    body = (
      <EmptyState
        icon="warning"
        title={text('servicesFailedTitle')}
        description={text('adminFailedText')}
        actions={
          <Button variant="secondary" onClick={() => void list.refetch()}>
            {text('retry')}
          </Button>
        }
      />
    );
  } else if (items.length === 0) {
    body =
      term.trim() !== '' ? (
        <p className="m-0 text-data text-text-muted">{text('noMatch', { text: term.trim() })}</p>
      ) : (
        <EmptyState
          icon="list"
          title={text('noServicesTitle')}
          description={text('noServicesText')}
        />
      );
  } else {
    body = (
      <>
        <ServiceTable
          items={items}
          branchName={branchName}
          typeName={typeName}
          onOpen={(id) => {
            setOpened({ kind: 'one', id });
          }}
        />
        {list.hasNextPage && (
          <Button
            variant="secondary"
            disabled={list.isFetchingNextPage}
            onClick={() => void list.fetchNextPage()}
          >
            {text('showMore')}
          </Button>
        )}
      </>
    );
  }

  const form =
    opened === null ? null : opened.kind === 'new' ? (
      <ServiceForm
        key="new"
        read={null}
        branches={place.branches}
        types={typeItems}
        readOnly={readOnly}
        onClose={() => {
          setOpened(null);
        }}
        onOpen={(id) => {
          setOpened({ kind: 'one', id });
        }}
        onSaved={saved}
        onReload={() => undefined}
      />
    ) : one.data ? (
      <ServiceForm
        key={`${one.data.id}:${String(one.data.version)}`}
        read={one.data}
        branches={place.branches}
        types={typeItems}
        readOnly={readOnly}
        onClose={() => {
          setOpened(null);
        }}
        onOpen={(id) => {
          setOpened({ kind: 'one', id });
        }}
        onSaved={saved}
        onReload={() => void one.refetch()}
      />
    ) : one.isError ? (
      <Callout tone="danger" title={text('servicesFailedTitle')}>
        {text('adminFailedText')}
      </Callout>
    ) : (
      <Skeleton className="h-16 w-full" />
    );

  return (
    <div className="flex flex-col gap-5">
      {place.access.support ? (
        <Callout tone="info" title={text('supportTitle')}>
          {text('supportServicesText')}
        </Callout>
      ) : (
        !online && (
          <Callout tone="warning" icon="wifi-slash" title={text('offlineServicesTitle')}>
            {text('offlineServicesText')}
          </Callout>
        )
      )}
      {tools}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        <Card className="min-w-0 flex-1">
          <CardHeader
            headingLevel={2}
            title={text('servicesCard')}
            description={text('servicesCardSub')}
          />
          <CardBody className="flex flex-col gap-3">{body}</CardBody>
        </Card>
        {form && <div className="lg:w-(--shifa-width-120)">{form}</div>}
      </div>
    </div>
  );
}
