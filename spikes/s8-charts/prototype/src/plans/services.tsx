// «الأسعار والخدمات» with the dental details: the clinic's treatments, their prices and their signs.
import {
  Badge,
  Button,
  Callout,
  DataTable,
  DecimalField,
  Dialog,
  DialogContent,
  EmptyState,
  Input,
  NumberInput,
  SegmentedControl,
  Select,
  Switch,
} from '@shifa/ui';
import { useState } from 'react';
import { Crumbs, closes, Line } from './frame.tsx';
import { type Cur, money } from './model.ts';
import { READY, TO_PICK, type Treatment } from './ready.ts';
import { CURS, PickDialog, PricesDialog } from './services-lists.tsx';

const opts = (list: readonly string[]) => list.map((v) => ({ value: v, label: v }));

function EditDialog({
  of,
  onSave,
  onClose,
}: {
  of: Treatment;
  onSave: (t: Treatment) => void;
  onClose: () => void;
}) {
  const [t, setT] = useState(of);
  const [english, setEnglish] = useState('');
  const [price, setPrice] = useState(of.price === undefined ? '' : String(of.price));
  const set = (over: Partial<Treatment>) => {
    setT({ ...t, ...over });
  };
  return (
    <Dialog open onOpenChange={closes(onClose)}>
      <DialogContent
        title={of.name}
        description="السعر الجديد للخطط الجديدة. ما قُبل يبقى على سعره."
        closeLabel="إغلاق"
        className="b2-wide"
      >
        <div className="b2-stack">
          <div className="b2-pair">
            <DecimalField label="السعر" scale={2} value={price} onValueChange={setPrice} />
            <Select
              label="العملة"
              items={CURS}
              value={t.cur ?? 'USD'}
              onValueChange={(v) => {
                set({ cur: (v ?? 'USD') as Cur });
              }}
            />
            <Select
              label="لأي فرع هذا السعر؟"
              items={opts(['كل الفروع', 'فرع النيل', 'فرع أعزاز'])}
              defaultValue="كل الفروع"
            />
            <Input
              label="الاسم بالإنكليزية"
              dir="ltr"
              value={english}
              onValueChange={setEnglish}
              hint="اختياري. يُطبع في التقارير المكتوبة بالإنكليزية."
            />
          </div>
          <Switch
            checked={!t.off}
            onCheckedChange={(on) => {
              set({ off: !on });
            }}
          >
            تقدّمه العيادة الآن
          </Switch>
          <h3>تفاصيل الأسنان</h3>
          <div className="b2-pair">
            <Select
              label="العلامة على المخطط"
              items={opts([
                ...new Set([
                  of.sign,
                  'حشوة · كومبوزيت',
                  'تاج · زيركون',
                  'قلع',
                  'زرعة',
                  'لا علامة على المخطط',
                ]),
              ])}
              value={t.sign}
              onValueChange={(v) => {
                set({ sign: v ?? t.sign });
              }}
              hint="حين تخطط لها على سن يُقترح هذا العلاج."
            />
            <Select
              label="يناسب"
              items={opts([
                'كل الأسنان',
                'الأسنان الأمامية',
                'الضواحك',
                'الأرحاء',
                'الأسنان اللبنية',
              ])}
              defaultValue={
                of.name.includes('رحى')
                  ? 'الأرحاء'
                  : of.name.includes('أمامي')
                    ? 'الأسنان الأمامية'
                    : 'كل الأسنان'
              }
            />
            <Select
              label="يُحسب لكل"
              items={opts(['السن', 'الوحدة', 'ربع الفك', 'الفك', 'الفم', 'الجلسة'])}
              value={t.per}
              onValueChange={(v) => {
                set({ per: v ?? t.per });
              }}
            />
            <NumberInput
              label="المدة المعتادة"
              unit="دقيقة"
              min={5}
              max={480}
              step={5}
              value={t.minutes}
              onValueChange={(v) => {
                set({ minutes: v ?? t.minutes });
              }}
            />
            <Select
              label="الموافقة التي يحتاجها"
              items={[
                { value: 'none', label: 'لا يحتاج موافقة' },
                ...opts(['عامة', 'قلع', 'سحب عصب', 'زرع', 'تقويم', 'تبييض']),
              ]}
              value={t.consent || 'none'}
              onValueChange={(v) => {
                set({ consent: v === 'none' ? '' : (v ?? '') });
              }}
            />
          </div>
          <Switch
            checked={t.lab}
            onCheckedChange={(lab) => {
              set({ lab });
            }}
          >
            يحتاج مختبر أسنان
          </Switch>
          <div className="v-acts v-foot">
            <Button
              variant="primary"
              onClick={() => {
                const rest = { ...t };
                delete rest.price;
                onSave(
                  price === '' ? rest : { ...rest, price: Number(price), cur: t.cur ?? 'USD' },
                );
              }}
            >
              احفظ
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

export function Services({ id }: { id: 'usual' | 'empty' | 'pick' }) {
  const [list, setList] = useState<readonly Treatment[]>(
    id === 'empty' ? [] : [...READY.slice(0, 6), ...TO_PICK.slice(2, 3), ...READY.slice(6)],
  );
  const [pick, setPick] = useState(id === 'pick');
  const [on, setOn] = useState<Treatment>();
  const [many, setMany] = useState(false);
  const bare = list.filter((t) => t.price === undefined).length;
  return (
    <div className="v-visit">
      <Crumbs way={['الإعدادات', 'الأسعار والخدمات']} />
      <div className="b2-between">
        <h1 className="b2-title">الأسعار والخدمات</h1>
        <div className="v-acts">
          <Button
            variant="primary"
            startIcon="plus"
            onClick={() => {
              setPick(true);
            }}
          >
            اختر من قائمة شفاء
          </Button>
          <Button>خدمة جديدة</Button>
        </div>
      </div>
      <div className="v-acts">
        {' '}
        <SegmentedControl
          aria-label="نوع الخدمة"
          items={[
            { value: 'all', label: 'كل الخدمات' },
            { value: 'dental', label: 'علاجات الأسنان', count: list.length },
          ]}
          defaultValue="dental"
        />
      </div>
      {bare > 0 ? (
        <Callout
          tone="warning"
          title={`${bare === 1 ? 'علاج واحد' : `${String(bare)} علاجات`} بلا سعر`}
          action={
            <Button
              size="sm"
              onClick={() => {
                setMany(true);
              }}
            >
              ضع الأسعار
            </Button>
          }
        >
          لا يدخل علاج خطة قبل أن يُسعَّر.
        </Callout>
      ) : null}
      {list.length === 0 ? (
        <EmptyState
          icon="tooth"
          title="لا علاجات أسنان بعد"
          description="ابدأ من قائمة شفاء: نحو 50 علاجًا جاهزًا، تختار ما تقدّمه عيادتك وتضع أسعارك."
          actions={
            <Button
              variant="primary"
              onClick={() => {
                setPick(true);
              }}
            >
              اختر من قائمة شفاء
            </Button>
          }
        />
      ) : (
        <DataTable
          aria-label="علاجات الأسنان"
          rows={list}
          getRowId={(t) => t.id}
          onRowAction={setOn}
          columns={[
            {
              id: 'name',
              header: 'العلاج',
              width: 'lg',
              cell: (t) => (
                <span className="b2-tags">
                  {t.name}
                  {t.off ? <Badge>موقوف</Badge> : null}
                </span>
              ),
            },
            { id: 'sign', header: 'على المخطط', value: (t) => t.sign },
            { id: 'per', header: 'لكل', value: (t) => t.per, width: 'sm' },
            {
              id: 'price',
              header: 'السعر',
              cell: (t) =>
                t.price === undefined ? (
                  <Badge tone="warning">بلا سعر</Badge>
                ) : (
                  <bdi>{money(t.price, t.cur ?? 'USD')}</bdi>
                ),
            },
            {
              id: 'consent',
              header: 'الموافقة',
              value: (t) => t.consent || 'لا تلزم',
              width: 'sm',
            },
          ]}
        />
      )}
      <Line icon="info">اضغط أي سطر لتعدّل سعره أو توقفه.</Line>
      {many ? (
        <PricesDialog
          list={list}
          onClose={() => {
            setMany(false);
          }}
          onSave={(next) => {
            setList(next);
            setMany(false);
          }}
        />
      ) : null}
      {pick ? (
        <PickDialog
          onClose={() => {
            setPick(false);
          }}
          onAdd={(more) => {
            setList([...more, ...list.filter((t) => !more.some((m) => m.id === t.id))]);
            setPick(false);
          }}
        />
      ) : null}
      {on ? (
        <EditDialog
          of={on}
          onClose={() => {
            setOn(undefined);
          }}
          onSave={(t) => {
            setList(list.map((o) => (o.id === t.id ? t : o)));
            setOn(undefined);
          }}
        />
      ) : null}
    </div>
  );
}
