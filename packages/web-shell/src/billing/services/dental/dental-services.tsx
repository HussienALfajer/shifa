// «علاجات الأسنان» on «الأسعار والخدمات» (slice B-02-03; design/screens/dental-plans/list, list-pick): the list and
// the one question open over it; whatever changed is read again, for both lists of services.
import { useToast } from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { usePlansText } from '../../../clinical/plans/words.ts';
import type { BillingPlace } from '../../frame.tsx';
import { type Service, servicesKey, type useDentalServices } from '../../setup-data.ts';
import { DentalDialog } from './dental-dialog.tsx';
import { DentalList } from './dental-list.tsx';
import { PickDialog } from './pick-dialog.tsx';
import { PricesDialog } from './prices-dialog.tsx';

export type DentalAsk =
  | { kind: 'pick' }
  | { kind: 'prices' }
  /** `of` null: a new one. */
  | { kind: 'one'; of: Service | null };

export function DentalServices({
  place,
  read,
  readOnly,
  hidden,
  ask,
  onAsk,
}: {
  place: BillingPlace;
  read: ReturnType<typeof useDentalServices>;
  readOnly: boolean;
  /** The other list is in front: only its questions stand here. */
  hidden: boolean;
  ask: DentalAsk | null;
  onAsk: (next: DentalAsk | null) => void;
}) {
  const text = usePlansText();
  const toast = useToast();
  const queryClient = useQueryClient();
  const close = () => {
    onAsk(null);
  };
  const changed = (title: string | null) => {
    if (title !== null) toast.show({ type: 'success', title });
    void queryClient.invalidateQueries({ queryKey: servicesKey(place.tenantId) });
    close();
  };
  return (
    <>
      {!hidden && (
        <DentalList
          read={read}
          readOnly={readOnly}
          onOpen={(of) => {
            onAsk({ kind: 'one', of });
          }}
          onPick={() => {
            onAsk({ kind: 'pick' });
          }}
          onPrices={() => {
            onAsk({ kind: 'prices' });
          }}
        />
      )}
      {ask?.kind === 'pick' && (
        <PickDialog
          tenantId={place.tenantId}
          onPicked={(count) => {
            changed(text('picked', { count }));
          }}
          onClose={close}
        />
      )}
      {ask?.kind === 'prices' && (
        <PricesDialog
          list={read.data ?? []}
          onSaved={(count) => {
            changed(text('pricesSaved', { count }));
          }}
          onReload={() => {
            changed(null);
          }}
          onClose={close}
        />
      )}
      {ask?.kind === 'one' && (
        <DentalDialog
          read={ask.of}
          branches={place.branches}
          onSaved={() => {
            changed(text('savedDental'));
          }}
          onReload={() => {
            changed(null);
          }}
          onClose={close}
        />
      )}
    </>
  );
}
