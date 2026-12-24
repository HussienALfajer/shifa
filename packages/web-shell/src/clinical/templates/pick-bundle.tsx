// «اختر باقة» (slice A-08-07; `A08ApplyBundle` states `pick`, `none`): one's bundles, then those the
// colleagues share, with what each holds; and the way to keep this visit's plan as a new one.
import { Button, Callout, EmptyState, SkeletonGroup, SkeletonText } from '@shifa/ui';
import { useRxText } from '../prescription/text.ts';
import { usePlanBundles } from './data.ts';
import { Row, Rows } from './rows.tsx';
import { partsWords, useTemplateText } from './text.ts';
import type { Bundle } from './use-apply.ts';

export function PickBundle({
  tenantId,
  online,
  onPick,
  onSave,
}: {
  tenantId: string;
  online: boolean;
  onPick: (bundle: Bundle) => void;
  onSave: () => void;
}) {
  const text = useTemplateText();
  const rx = useRxText();
  const mine = usePlanBundles(tenantId, 'mine', true);
  const shared = usePlanBundles(tenantId, 'shared', true);
  const failed = mine.isError || shared.isError;
  const items = [...(mine.data?.items ?? []), ...(shared.data?.items ?? [])];
  const save = (variant: 'primary' | 'ghost') => (
    <Button variant={variant} startIcon="plus" disabled={!online} onClick={onSave}>
      {text('saveVisit')}
    </Button>
  );
  if (!failed && (mine.isPending || shared.isPending))
    return (
      <SkeletonGroup label={text('pickLoading')}>
        <SkeletonText lines={6} />
      </SkeletonGroup>
    );
  return (
    <>
      {failed && (
        <Callout
          tone="danger"
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                if (mine.isError) void mine.refetch();
                if (shared.isError) void shared.refetch();
              }}
            >
              {text('retry')}
            </Button>
          }
        >
          {text('pickFailed')}
        </Callout>
      )}
      {items.length > 0 && (
        <Rows label={text('pickTitle')}>
          {items.map((b) => (
            <Row
              key={b.id}
              name={b.name}
              what={[b.own ? text('mine') : b.owner.name, partsWords(text, rx, b.parts)].join(
                ' · ',
              )}
              tools={
                <Button
                  size="sm"
                  aria-label={text('pickOf', { name: b.name })}
                  disabled={!online}
                  onClick={() => {
                    onPick(b);
                  }}
                >
                  {text('pick')}
                </Button>
              }
            />
          ))}
        </Rows>
      )}
      {items.length === 0 && !failed ? (
        <EmptyState
          icon="archive"
          title={text('bundlesEmptyTitle')}
          description={text('pickEmptyText')}
          actions={save('primary')}
        />
      ) : (
        <div>{save('ghost')}</div>
      )}
    </>
  );
}
