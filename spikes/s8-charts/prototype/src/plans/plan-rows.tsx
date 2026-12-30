// The treatments of a plan, by phase, as the dentist and reception see them.
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@shifa/ui';
import type { ReactNode } from 'react';
import { full, ITEM_WORD, type Item, money, net, PHASES } from './model.ts';

export interface RowActs {
  onDiscount: (i: Item) => void;
  onPhase: (i: Item, by: number) => void;
  onRemove: (i: Item) => void;
  onRecommend: (i: Item) => void;
  /** Another choice for the same place. */
  onInstead: (i: Item) => void;
  /** Offer again what the patient refused. */
  onAgain: (i: Item) => void;
}
function Price({ item }: { item: Item }) {
  const many = item.count > 1;
  return (
    <span className="b2-price">
      {net(item) < full(item) ? (
        <s className="text-caption text-text-muted">{money(full(item), item.cur)}</s>
      ) : null}
      <b>
        <bdi>{money(net(item), item.cur)}</bdi>
      </b>
      {many || net(item) < full(item) ? (
        <small className="text-caption text-text-muted">
          {[
            many ? `${String(item.count)} ${item.unit ?? ''} × ${money(item.price, item.cur)}` : '',
            item.off ? `حسم ${String(item.off)}%` : '',
            item.less ? `حسم ${money(item.less, item.cur)}` : '',
          ]
            .filter(Boolean)
            .join(' · ')}
        </small>
      ) : null}
    </span>
  );
}
export function Row({
  item,
  acts,
  prices,
  clinical = true,
  end,
}: {
  item: Item;
  acts?: RowActs | undefined;
  prices: boolean;
  /** False for reception: nothing about consents or the chart. */
  clinical?: boolean;
  end?: ReactNode;
}) {
  const [word, tone] = ITEM_WORD[item.state];
  const gone = ['declined', 'cancelled', 'impossible'].includes(item.state);
  return (
    <li className="b2-row" data-gone={gone}>
      <span className="b2-tooth" data-wide={item.at.length > 3}>
        {item.at}
      </span>
      <div className="b2-what">
        <b>{item.name}</b>
        <span className="text-caption text-text-muted">
          {[item.place, item.fromChart || !clinical ? '' : 'أُضيف من القائمة']
            .filter(Boolean)
            .join(' · ')}
        </span>
        <span className="b2-tags">
          {word ? <Badge tone={tone}>{item.doneOn ? `${word} ${item.doneOn}` : word}</Badge> : null}
          {item.begun ? (
            <Badge tone="warning">
              {clinical ? `بدأت، ${item.begun.times} في ${item.begun.last}` : 'بدأت'}
            </Badge>
          ) : null}
          {item.begun && !item.booked && !gone ? (
            <Badge tone="outline">جلستها القادمة غير محجوزة</Badge>
          ) : null}
          {item.booked ? (
            <Badge tone="info" icon="calendar">
              {`محجوز ${item.booked}`}
            </Badge>
          ) : null}
          {clinical && item.consent === 'missing' && !gone && item.state !== 'done' ? (
            <Badge tone="outline">تحتاج موافقة موقّعة</Badge>
          ) : null}
        </span>
      </div>
      {prices ? <Price item={item} /> : null}
      {end}
      {acts ? (
        <Menu
          onAction={(v) => {
            if (v === 'off') acts.onDiscount(item);
            if (v === 'later') acts.onPhase(item, 1);
            if (v === 'sooner') acts.onPhase(item, -1);
            if (v === 'best') acts.onRecommend(item);
            if (v === 'out') acts.onRemove(item);
            if (v === 'instead') acts.onInstead(item);
            if (v === 'again') acts.onAgain(item);
          }}
        >
          <MenuTrigger icon="dots" variant="ghost" aria-label={`خيارات ${item.name} ${item.at}`} />
          <MenuContent>
            {item.state === 'declined' ? (
              <MenuItem value="again">أعد عرضه على المريض</MenuItem>
            ) : (
              <>
                <MenuItem value="off">حسم على هذا العلاج</MenuItem>
                <MenuItem value="instead">أضف بديلًا عنه</MenuItem>
                {item.choice && !item.recommended ? (
                  <MenuItem value="best">اجعله الخيار المقترح</MenuItem>
                ) : null}
                <MenuItem value="sooner" disabled={item.phase === 0}>
                  انقله إلى المرحلة السابقة
                </MenuItem>
                <MenuItem value="later" disabled={item.phase === 2}>
                  انقله إلى المرحلة التالية
                </MenuItem>
                <MenuItem value="out" danger disabled={item.begun !== undefined}>
                  {item.begun ? 'بدأت، فلا تخرج من الخطة' : 'أخرجه من الخطة'}
                </MenuItem>
              </>
            )}
          </MenuContent>
        </Menu>
      ) : null}
    </li>
  );
}

/** The rows of a phase; choices for one place stand together in a frame. */
export function Rows({ items, row }: { items: readonly Item[]; row: (i: Item) => ReactNode }) {
  const seen = new Set<string>();
  return (
    <ul className="b2-rows">
      {items.map((i) => {
        if (!i.choice) return row(i);
        if (seen.has(i.choice)) return null;
        seen.add(i.choice);
        const group = items.filter((o) => o.choice === i.choice);
        if (group.length === 1) return row(i);
        return (
          <li key={i.choice} className="b2-choice">
            <p className="text-caption text-text-muted">
              حلول للمكان نفسه، يختار المريض واحدًا. يُحسب في المجموع
              {group.some((o) => o.state === 'accepted') ? ' ما اختاره.' : ' الخيار المقترح.'}
            </p>
            <ul className="b2-rows">
              {group.map((o) => (
                <li key={o.id} className="b2-option">
                  {o.recommended ? <Badge tone="brand">الخيار المقترح</Badge> : null}
                  <ul className="b2-rows">{row(o)}</ul>
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ul>
  );
}

export function Phases({
  items,
  row,
  foot,
}: {
  items: readonly Item[];
  row: (i: Item) => ReactNode;
  foot?: ((phase: number) => ReactNode) | undefined;
}) {
  return PHASES.map((name, p) => {
    const of = items.filter((i) => i.phase === p);
    if (of.length === 0) return null;
    return (
      <Card key={name}>
        <CardHeader title={name} actions={foot?.(p)} />
        <CardBody>
          <Rows items={of} row={row} />
        </CardBody>
      </Card>
    );
  });
}
export const Add = ({ onAdd }: { onAdd: () => void }) => (
  <Button startIcon="plus" onClick={onAdd}>
    أضف علاجًا
  </Button>
);
