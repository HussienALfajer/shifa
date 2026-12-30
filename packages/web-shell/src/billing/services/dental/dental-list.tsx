// «علاجات الأسنان» of the price list (slice B-02-03; design/screens/dental-plans/list, list-empty; spec
// B-02a criteria 1–3): each treatment with its sign on the chart, what it is counted by, its price and
// the consent it needs. A press on a row opens it; one without a price is said first.
import {
  Badge,
  Button,
  Callout,
  DataTable,
  EmptyState,
  Icon,
  Skeleton,
  SkeletonGroup,
} from '@shifa/ui';
import { moneyText, perWord, signWords, usePlansText } from '../../../clinical/plans/words.ts';
import { useDentalText } from '../../../clinical/teeth/text.ts';
import type { Service, useDentalServices } from '../../setup-data.ts';
import { useBillingText } from '../../text.ts';

type DentalService = Service & { dental: NonNullable<Service['dental']> };
const isDental = (s: Service): s is DentalService => s.dental !== null;

export function DentalList({
  read,
  readOnly,
  onOpen,
  onPick,
  onPrices,
}: {
  read: ReturnType<typeof useDentalServices>;
  /** Support or offline: shown, never changed. */
  readOnly: boolean;
  onOpen: (s: Service) => void;
  onPick: () => void;
  onPrices: () => void;
}) {
  const text = usePlansText();
  const teeth = useDentalText();
  const billing = useBillingText();
  const money = moneyText(billing);
  if (read.isPending)
    return (
      <SkeletonGroup label={text('loadingDental')}>
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </SkeletonGroup>
    );
  if (read.isError)
    return (
      <Callout
        tone="danger"
        title={text('dentalFailed')}
        action={
          <Button size="sm" onClick={() => void read.refetch()}>
            {text('retry')}
          </Button>
        }
      >
        {text('dentalFailedText')}
      </Callout>
    );
  const rows = read.data.filter(isDental);
  if (rows.length === 0)
    return (
      <EmptyState
        headingLevel={2}
        icon="tooth"
        title={text('noDentalTitle')}
        description={text('noDentalText')}
        actions={
          readOnly ? undefined : (
            <Button variant="primary" onClick={onPick}>
              {text('pickReady')}
            </Button>
          )
        }
      />
    );
  const bare = rows.filter((s) => s.price === null).length;
  return (
    <div className="flex min-w-0 flex-col gap-4">
      {bare > 0 && (
        <Callout
          tone="warning"
          title={text('unpricedTitle', { count: bare })}
          action={
            readOnly ? undefined : (
              <Button size="sm" onClick={onPrices}>
                {text('setPrices')}
              </Button>
            )
          }
        >
          {text('unpricedText')}
        </Callout>
      )}
      <DataTable
        aria-label={text('dentalServices')}
        rows={rows}
        getRowId={(s) => s.id}
        {...(readOnly ? {} : { onRowAction: onOpen })}
        columns={[
          {
            id: 'name',
            header: text('colTreatment'),
            width: 'lg',
            cell: (s) => (
              <span className="flex flex-wrap items-center gap-2">
                {s.name}
                {!s.active && <Badge>{text('off')}</Badge>}
              </span>
            ),
          },
          {
            id: 'sign',
            header: text('colSign'),
            value: (s) => signWords(text, teeth, s.dental.fits),
          },
          {
            id: 'per',
            header: text('colPer'),
            value: (s) => perWord(text, s.dental.per),
            width: 'sm',
          },
          {
            id: 'price',
            header: text('colPrice'),
            cell: (s) =>
              s.price === null ? (
                <Badge tone="warning">{text('unpriced')}</Badge>
              ) : (
                <bdi className="tabular-nums">{money(s.price)}</bdi>
              ),
          },
          {
            id: 'consent',
            header: text('colConsent'),
            value: ({ dental: { consentKind: kind } }) =>
              kind === null ? text('consentFree') : text(`consent_${kind}`),
            width: 'sm',
          },
        ]}
      />
      {!readOnly && (
        <p className="m-0 flex items-center gap-2 text-caption leading-body text-text-muted">
          <Icon name="info" />
          {text('pressRow')}
        </p>
      )}
    </div>
  );
}
