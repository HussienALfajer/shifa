// «إغلاق اليوم بكل عملة» (slice A-06-12; drawing `A06Sessions`; gap 40): a card per currency of
// the branch day, never netted (criterion 24).
import { Badge } from '@shifa/ui';
import { useBillingText } from '../text.ts';
import type { SessionDay } from './sessions-data.ts';
import { dayCardOf } from './sessions-view.ts';

export function DayCards({ day }: { day: SessionDay }) {
  const text = useBillingText();
  if (day.day.length === 0) return null;
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {day.day.map((c) => {
        const card = dayCardOf(text, c, day.sessions);
        return (
          <section
            key={card.currency}
            data-slot="day-card"
            aria-label={card.name}
            className="flex flex-col gap-2 rounded-card border border-border-default bg-bg-surface p-4"
          >
            <div className="flex items-center gap-2">
              <h3 className="m-0 flex-1 text-data font-semibold">{card.name}</h3>
              {card.badge !== null && <Badge tone={card.badge.tone}>{card.badge.label}</Badge>}
            </div>
            <span className="text-heading-sm font-semibold tabular-nums">
              <bdi>{card.big}</bdi>
            </span>
            <dl className="m-0 grid grid-cols-2 gap-x-3 gap-y-1 text-data">
              {card.rows.map((r) => (
                <div key={r.label} className="contents">
                  <dt className="text-text-muted">{r.label}</dt>
                  <dd className="m-0 text-end tabular-nums">
                    <bdi>{r.value}</bdi>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        );
      })}
    </div>
  );
}
