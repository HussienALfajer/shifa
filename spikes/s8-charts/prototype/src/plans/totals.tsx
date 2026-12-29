// The sums of a plan: one for each currency, never one of them all.
import { Badge, Card, CardBody, CardHeader } from '@shifa/ui';
import type { ReactNode } from 'react';
import {
  type Cur,
  counted,
  type Extra,
  type Item,
  money,
  net,
  taken,
  totals,
  waiting,
  worth,
} from './model.ts';

const IN: Readonly<Record<Cur, string>> = {
  USD: 'بالدولار',
  TRY: 'بالليرة التركية',
  SYP: 'بالليرة السورية',
};
export function Sums({
  items,
  extra = {},
  big = true,
}: {
  items: readonly Item[];
  extra?: Extra;
  big?: boolean;
}) {
  return (
    <dl className="b2-sums" data-big={big}>
      {totals(counted(items), extra).map((s) => (
        <div key={s.cur}>
          <dt className="text-caption text-text-muted">{IN[s.cur]}</dt>
          <dd>
            <b>
              <bdi>{money(s.sum, s.cur)}</bdi>
            </b>
            {s.before > s.sum ? (
              <small className="text-caption text-text-muted">
                {`بعد حسم ${money(s.before - s.sum, s.cur)}`}
              </small>
            ) : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}
/** Once the patient accepted something: what they accepted, and what still waits. */
function Split({ items }: { items: readonly Item[] }) {
  const yes = totals(taken(items));
  const wait = totals(waiting(items));
  const curs = (['USD', 'TRY', 'SYP'] as const).filter((c) =>
    [...yes, ...wait].some((s) => s.cur === c),
  );
  return (
    <dl className="b2-sums" data-big="true">
      {curs.map((c) => {
        const more = wait.find((s) => s.cur === c);
        return (
          <div key={c}>
            <dt className="text-caption text-text-muted">{`قبله المريض، ${IN[c]}`}</dt>
            <dd>
              <b>
                <bdi>{money(yes.find((s) => s.cur === c)?.sum ?? 0, c)}</bdi>
              </b>
              {more ? (
                <small className="text-caption text-text-muted">
                  {`وينتظر رده ${money(more.sum, c)}`}
                </small>
              ) : null}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
export function Worth({ items }: { items: readonly Item[] }) {
  return (
    <details className="b2-about text-caption">
      <summary>ما يعادله اليوم، للاطلاع</summary>
      <div className="text-text-muted">
        {totals(counted(items)).map((s) => (
          <p key={s.cur}>
            {`${money(s.sum, s.cur)} = ${(['USD', 'TRY', 'SYP'] as const)
              .filter((c) => c !== s.cur)
              .map((c) => worth(s.sum, s.cur, c))
              .join(' = ')}`}
          </p>
        ))}
        <p>بسعر صرف العيادة اليوم 09:05. يوم الدفع يُحسب بسعر يومه.</p>
      </div>
    </details>
  );
}
export function SumCard({
  title,
  badge,
  items,
  extra,
  prices,
  children,
}: {
  title: string;
  badge: readonly [string, 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'outline'];
  items: readonly Item[];
  extra?: Extra | undefined;
  prices: boolean;
  children?: ReactNode;
}) {
  const kept = items.filter((i) => i.state === 'impossible' && i.charged);
  return (
    <Card className="b2-side">
      <CardHeader title={title} actions={<Badge tone={badge[1]}>{badge[0]}</Badge>} />
      <CardBody>
        <div className="b2-stack">
          {!prices ? (
            <p className="text-caption text-text-muted">
              لا ترى الأسعار. يغيّر ذلك صاحب العيادة من شاشة الفريق.
            </p>
          ) : taken(items).length > 0 ? (
            <Split items={items} />
          ) : (
            <Sums items={items} {...(extra ? { extra } : {})} />
          )}
          {prices && kept.length > 0 ? (
            <p className="text-caption">
              {`باقٍ في الحساب عن علاج لم يعد ممكنًا: ${kept.map((i) => money(net(i), i.cur)).join('، ')}`}
            </p>
          ) : null}
          {children}
          {prices && counted(items).length > 0 ? <Worth items={items} /> : null}
        </div>
      </CardBody>
    </Card>
  );
}
