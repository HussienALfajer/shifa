// «الحمايات» of «أسعار الصرف» (slice A-06-10; drawing `A06RateAdmin`; screen contract row of
// `GET /billing/context`): the limits the server applies to a new rate, from «إعدادات الفوترة».
import { Card } from '@shifa/ui';
import type { BillingContext } from '../data.ts';
import { OLD_POUND, useBillingText } from '../text.ts';

export function GuardsCard({ context }: { context: BillingContext | undefined }) {
  const text = useBillingText();
  if (!context) return null;
  const rows = [
    {
      id: 'stale',
      label: text('guardStale'),
      value: text('guardStaleValue', { hours: context.staleHours }),
    },
    {
      id: 'confirm',
      label: text('guardConfirm'),
      value: text('guardPct', { pct: context.confirmChangePct }),
    },
    {
      id: 'pound',
      label: text('guardOldPound', { hundred: OLD_POUND }),
      value: text('guardAlways'),
    },
    {
      id: 'override',
      label: text('guardOverride'),
      value: text('guardPct', { pct: context.overrideMaxPct }),
    },
  ];
  return (
    <section aria-labelledby="rate-guards">
      <Card>
        <div className="flex flex-col gap-3 p-5">
          <div className="flex flex-col gap-1">
            <h2 id="rate-guards" className="m-0 text-heading-sm leading-heading font-semibold">
              {text('guardsTitle')}
            </h2>
            <p className="m-0 text-caption text-text-muted">{text('guardsSub')}</p>
          </div>
          <dl className="m-0 flex flex-col gap-2">
            {rows.map((r) => (
              <div key={r.id} className="flex items-baseline justify-between gap-3">
                <dt className="text-data text-text-muted">{r.label}</dt>
                <dd className="m-0 text-data font-semibold">{r.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Card>
    </section>
  );
}
