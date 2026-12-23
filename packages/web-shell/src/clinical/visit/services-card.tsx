// «الخدمات» of the visit (slice A-07-12; `A07Visit`; spec A-07 criterion 17): what is on the
// patient's invoice from this visit, and for its doctor while it is a draft the usual services as
// one press, the whole price list, and taking out what a doctor added. A price shows only when the
// server sent one, and is never changed here.
import type { Schemas } from '@shifa/api-client-ts';
import type { ClinicalKey } from '@shifa/i18n';
import {
  Button,
  Callout,
  Combobox,
  IconButton,
  SkeletonGroup,
  SkeletonText,
  useToast,
} from '@shifa/ui';
import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { formatPrice, type WireMoney } from '../../billing/format.ts';
import { CURRENCY_SYMBOL, useBillingText } from '../../billing/text.ts';
import { useShell } from '../../providers.tsx';
import { type ClinicalResult, clinicalKey, clinicalResult, type Visit } from '../data.ts';
import { Nothing, Panel } from '../panel.tsx';
import { useClinicalText } from '../text.ts';

type Service = Visit['services'][number];
type Choices = Schemas['VisitServiceChoices'];
type Choice = Choices['items'][number];

/** The usual ones shown as buttons; the rest are in the list. */
const USUAL_MAX = 5;

/** The visit type's own service first, then the doctor's most used, without repeating one. */
export function usualOf({ items, typeServiceId, frequentIds }: Choices): Choice[] {
  const ids = [...new Set([...(typeServiceId === null ? [] : [typeServiceId]), ...frequentIds])];
  return ids.flatMap((id) => items.find((s) => s.serviceId === id) ?? []).slice(0, USUAL_MAX);
}

function refusalWord(result: ClinicalResult<unknown>): ClinicalKey {
  if (result.kind !== 'refused') return 'serviceLost';
  const word: Record<string, ClinicalKey> = {
    invoice_not_draft: 'serviceIssued',
    no_rate_today: 'serviceNoRate',
    invoice_full: 'serviceInvoiceFull',
    discount_exceeds: 'serviceDiscount',
    own_line: 'serviceOwnLine',
  };
  return word[result.code] ?? (result.status === 429 ? 'serviceLost' : 'serviceStale');
}

function useChoices(tenantId: string, visitId: string, enabled: boolean) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...clinicalKey(tenantId), 'service-choices', visitId],
    queryFn: async (): Promise<Choices> => {
      const { data } = await shell.api.GET('/clinical/visits/{id}/services/choices', {
        params: { path: { id: visitId } },
      });
      if (!data) throw new Error('GET /clinical/visits/:id/services/choices failed');
      return data;
    },
    enabled: enabled && tenantId !== '',
    staleTime: 60_000,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

function AddServices({
  tenantId,
  visitId,
  disabled,
  priceOf,
  onAdd,
}: {
  tenantId: string;
  visitId: string;
  disabled: boolean;
  priceOf: (price: WireMoney) => string;
  onAdd: (service: Choice) => void;
}) {
  const text = useClinicalText();
  const choices = useChoices(tenantId, visitId, true);
  const [listed, setListed] = useState(false);
  if (choices.isPending)
    return (
      <SkeletonGroup label={text('loading')}>
        <SkeletonText lines={1} />
      </SkeletonGroup>
    );
  if (!choices.data)
    return (
      <Callout
        tone="warning"
        action={
          <Button variant="secondary" size="sm" onClick={() => void choices.refetch()}>
            {text('retry')}
          </Button>
        }
      >
        {text('servicesListFailed')}
      </Callout>
    );
  const { items } = choices.data;
  if (items.length === 0) return <Nothing>{text('servicesListEmpty')}</Nothing>;
  const usual = usualOf(choices.data);
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label={text('servicesUsual')} className="flex flex-wrap gap-2">
        {usual.length > 0 && (
          <span className="self-center text-caption text-text-muted">{text('servicesAdd')}</span>
        )}
        {usual.map((s) => (
          <Button
            key={s.serviceId}
            variant="secondary"
            size="sm"
            disabled={disabled}
            aria-label={text('serviceAddOf', { name: s.name })}
            onClick={() => {
              onAdd(s);
            }}
          >
            {s.name}
          </Button>
        ))}
        {/* With no usual one it is the card's only way to add: said as «أضف خدمة». */}
        <Button
          variant={usual.length > 0 ? 'ghost' : 'secondary'}
          size="sm"
          startIcon={usual.length > 0 ? 'magnifying-glass' : 'plus'}
          disabled={disabled}
          aria-expanded={listed}
          onClick={() => {
            setListed(!listed);
          }}
        >
          {text(usual.length > 0 ? 'serviceFromList' : 'serviceAdd')}
        </Button>
      </div>
      {listed && (
        <Combobox
          label={text('serviceSearch')}
          emptyMessage={text('serviceSearchNone')}
          value={null}
          disabled={disabled}
          items={items.map((s) => ({
            value: s.serviceId,
            label: s.name,
            ...(s.price === undefined ? {} : { description: priceOf(s.price) }),
          }))}
          onValueChange={(id) => {
            const chosen = items.find((s) => s.serviceId === id);
            if (!chosen) return;
            setListed(false);
            onAdd(chosen);
          }}
        />
      )}
    </div>
  );
}

export function ServicesCard({
  tenantId,
  visit,
  online,
  around,
}: {
  tenantId: string;
  visit: Visit;
  online: boolean;
  /** Runs a write; when it answers true the visit is read again. */
  around: (write: () => Promise<boolean>) => Promise<boolean>;
}) {
  const text = useClinicalText();
  const billing = useBillingText();
  const toast = useToast();
  const { shell } = useShell();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<ClinicalKey | null>(null);
  // An add that got no answer may have been done: pressed again it is the same command, until a
  // read of the visit shows a new line of that service; then another press is another one.
  const unanswered = useRef(new Map<string, { commandId: string; lines: ReadonlySet<string> }>());
  const linesOf = (serviceId: string) =>
    visit.services.filter((s) => s.serviceId === serviceId).map((s) => s.invoiceLineId);
  const mayAdd = visit.allowed.includes('add_service');
  const mayRemove = visit.allowed.includes('remove_service');
  const off = !online || busy;
  const priced = visit.services.some((s) => s.price !== undefined);
  const priceOf = (price: WireMoney) =>
    `${formatPrice(price)} ${billing(CURRENCY_SYMBOL[price.currency as keyof typeof CURRENCY_SYMBOL])}`;

  const write = async (send: () => Promise<ClinicalResult<unknown>>, done: () => void) => {
    setBusy(true);
    setFailure(null);
    await around(async () => {
      const result = await send();
      if (result.kind === 'ok') done();
      else setFailure(refusalWord(result));
      // Refused: the lines on the screen may be older than the server's.
      return result.kind === 'ok' || (result.kind === 'refused' && result.status !== 429);
    });
    setBusy(false);
  };
  const add = ({ serviceId, name }: Choice) => {
    const lines = linesOf(serviceId);
    const held = unanswered.current.get(serviceId);
    const same = held !== undefined && lines.every((id) => held.lines.has(id));
    const sent = same ? held : { commandId: crypto.randomUUID(), lines: new Set(lines) };
    const { commandId } = sent;
    unanswered.current.set(serviceId, sent);
    return write(
      async () => {
        const result = await clinicalResult(() =>
          shell.api.POST('/clinical/visits/{id}/services', {
            params: { path: { id: visit.id } },
            body: { commandId, serviceId, quantity: 1 },
          }),
        );
        if (result.kind !== 'noAnswer') unanswered.current.delete(serviceId);
        return result;
      },
      () => {
        toast.show({
          type: 'success',
          title: text('serviceAdded', { name }),
          description: text('serviceAddedText'),
        });
      },
    );
  };
  const remove = ({ invoiceLineId, name }: Service) =>
    write(
      () =>
        clinicalResult(() =>
          shell.api.DELETE('/clinical/visits/{id}/services/{invoiceLineId}', {
            params: { path: { id: visit.id, invoiceLineId } },
          }),
        ),
      () => {
        toast.show({ type: 'success', title: text('serviceRemoved', { name }) });
      },
    );

  return (
    <Panel
      data-testid="visit-services"
      title={text('services')}
      {...(visit.services.length === 0
        ? {}
        : { caption: text(priced ? 'servicesPrices' : 'servicesNoPrice') })}
    >
      {failure !== null && (
        <Callout tone="danger" title={text('serviceFailedTitle')}>
          {text(failure)}
        </Callout>
      )}
      {visit.services.length === 0 ? (
        <Nothing>{text('servicesNone')}</Nothing>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {visit.services.map((s) => (
            <li
              key={s.invoiceLineId}
              className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border-default py-2 first:border-t-0"
            >
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <strong className="text-data leading-body">{s.name}</strong>
                <span className="text-caption leading-body text-text-muted">
                  {[
                    ...(s.quantity > 1 ? [text('serviceQuantity', { count: s.quantity })] : []),
                    s.addedByName === null
                      ? text('serviceReception')
                      : text('serviceAddedBy', { name: s.addedByName }),
                  ].join(' · ')}
                </span>
              </span>
              {s.price !== undefined && (
                <bdi className="text-data font-semibold tabular-nums">{priceOf(s.price)}</bdi>
              )}
              {mayRemove && s.removable && (
                <IconButton
                  icon="trash"
                  variant="ghost"
                  label={text('serviceRemoveOf', { name: s.name })}
                  disabled={off}
                  onClick={() => remove(s)}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      {mayAdd && (
        <AddServices
          tenantId={tenantId}
          visitId={visit.id}
          disabled={off}
          priceOf={priceOf}
          onAdd={(s) => void add(s)}
        />
      )}
    </Panel>
  );
}
