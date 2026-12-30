// Many treatments at once: picking them from Shifa's list, and pricing them.
import {
  Button,
  Callout,
  Checkbox,
  DecimalField,
  Dialog,
  DialogContent,
  EmptyState,
  Input,
  SegmentedControl,
} from '@shifa/ui';
import { useState } from 'react';
import { Ask } from './ask.tsx';
import { closes } from './frame.tsx';
import { type Cur, SIGN } from './model.ts';
import { TO_PICK, type Treatment } from './ready.ts';

export const CURS = (['USD', 'TRY', 'SYP'] as const).map((c) => ({ value: c, label: SIGN[c] }));

export function PickDialog({
  onAdd,
  onClose,
}: {
  onAdd: (list: readonly Treatment[]) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<Readonly<Record<string, { price: string; cur: Cur }>>>({});
  const list = TO_PICK.filter((t) => `${t.name} ${t.group}`.includes(text.trim()));
  const chosen = Object.entries(picked);
  const bare = chosen.filter(([, v]) => v.price === '').length;
  return (
    <Dialog open onOpenChange={closes(onClose)}>
      <DialogContent
        title="اختر من قائمة شفاء"
        description="علاجات أسنان جاهزة مربوطة بعلاماتها على المخطط. السعر يضعه صاحب العيادة."
        closeLabel="إغلاق"
        className="b2-wide"
      >
        <div className="b2-stack">
          <Input
            label="بحث"
            startIcon="magnifying-glass"
            value={text}
            onValueChange={setText}
            placeholder="الاسم أو المجموعة"
          />
          <ul className="b2-rows">
            {list.map((t) => {
              const p = picked[t.id];
              return (
                <li key={t.id} className="b2-row b2-pick">
                  <Checkbox
                    checked={p !== undefined}
                    description={`${t.group} · لكل ${t.per} · ${String(t.minutes)} دقيقة`}
                    onCheckedChange={(on) => {
                      const rest = Object.fromEntries(chosen.filter(([k]) => k !== t.id));
                      setPicked(on ? { ...picked, [t.id]: { price: '', cur: 'USD' } } : rest);
                    }}
                  >
                    {t.name}
                  </Checkbox>
                  {p ? (
                    <div className="b2-amount">
                      <DecimalField
                        aria-label={`سعر ${t.name}`}
                        scale={2}
                        size="sm"
                        value={p.price}
                        placeholder="السعر"
                        onValueChange={(price) => {
                          setPicked({ ...picked, [t.id]: { ...p, price } });
                        }}
                      />
                      <SegmentedControl
                        aria-label={`عملة ${t.name}`}
                        items={CURS}
                        value={p.cur}
                        onValueChange={(cur) => {
                          setPicked({ ...picked, [t.id]: { ...p, cur: cur as Cur } });
                        }}
                      />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {list.length === 0 ? (
            <EmptyState
              icon="magnifying-glass"
              title="لا علاج بهذا الاسم"
              description="أضفه بنفسك من «خدمة جديدة»."
            />
          ) : null}
          {bare > 0 ? (
            <Callout tone="warning">
              {`${bare === 1 ? 'علاج واحد' : `${String(bare)} علاجات`} بلا سعر: تُضاف ولا تدخل خطة حتى تسعّرها.`}
            </Callout>
          ) : null}
          <div className="v-acts v-foot">
            <Button
              variant="primary"
              disabled={chosen.length === 0}
              onClick={() => {
                onAdd(
                  TO_PICK.filter((t) => picked[t.id]).map((t) => {
                    const p = picked[t.id];
                    return p?.price ? { ...t, price: Number(p.price), cur: p.cur } : t;
                  }),
                );
              }}
            >
              {`أضف إلى قائمتي (${String(chosen.length)})`}
            </Button>
            <Button variant="ghost" onClick={onClose}>
              إلغاء
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Many prices in one go: the ones without a price first. */
export function PricesDialog({
  list,
  onSave,
  onClose,
}: {
  list: readonly Treatment[];
  onSave: (next: readonly Treatment[]) => void;
  onClose: () => void;
}) {
  const [next, setNext] = useState(list);
  const rows = [...next].sort((a, b) => Number(bareAt(list, a)) - Number(bareAt(list, b)));
  const set = (id: string, over: Partial<Treatment>) => {
    setNext(next.map((t) => (t.id === id ? { ...t, ...over } : t)));
  };
  return (
    <Ask
      title="أسعار علاجات الأسنان"
      text="السعر الجديد للخطط الجديدة. ما قبله المرضى يبقى على سعره."
      wide
      ok="احفظ الأسعار"
      onOk={() => {
        onSave(next);
      }}
      onClose={onClose}
    >
      <ul className="b2-rows">
        {rows.map((t) => (
          <li key={t.id} className="b2-row b2-pick">
            <span className="b2-what">
              <b>{t.name}</b>
              <span className="text-caption text-text-muted">{`لكل ${t.per}`}</span>
            </span>
            <div className="b2-amount">
              <DecimalField
                aria-label={`سعر ${t.name}`}
                scale={2}
                size="sm"
                placeholder="السعر"
                value={t.price === undefined ? '' : String(t.price)}
                onValueChange={(v) => {
                  if (v !== '') set(t.id, { price: Number(v), cur: t.cur ?? 'USD' });
                }}
              />
              <SegmentedControl
                aria-label={`عملة ${t.name}`}
                items={CURS}
                value={t.cur ?? 'USD'}
                onValueChange={(v) => {
                  set(t.id, { cur: v as Cur });
                }}
              />
            </div>
          </li>
        ))}
      </ul>
    </Ask>
  );
}
const bareAt = (list: readonly Treatment[], t: Treatment) =>
  list.find((o) => o.id === t.id)?.price !== undefined;
