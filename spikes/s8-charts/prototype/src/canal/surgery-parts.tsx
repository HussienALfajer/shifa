// What is asked in the surgery note: about each tooth, and once about the operation.
import { Badge, Button, Callout, DatePicker, DecimalField, Textarea } from '@shifa/ui';
import { dashed, slashed } from '../care/row.tsx';
import { Box } from '../plans/ask.tsx';
import { Line } from '../plans/frame.tsx';
import { toothName } from '../words.ts';
import { Chips } from './field.tsx';
import {
  BLEED,
  DRUGS,
  HOW,
  HURT,
  NUMB,
  type OpenTooth,
  OUTS,
  type Out,
  type Surgery,
  type Way,
} from './surgery-model.ts';

const WEEK = '12/01/2027';
export function ToothBox({
  t,
  stands,
  onTooth,
}: {
  t: OpenTooth;
  /** After «تم اليوم»: it came out, or it stays planned. The note does not change that. */
  stands?: 'out' | 'stays' | undefined;
  onTooth: (t: OpenTooth) => void;
}) {
  const outs = stands === 'out' ? OUTS.filter((o) => o !== 'لم يُقلع اليوم') : OUTS;
  return (
    <Box
      title={`السن ${String(t.n)}، ${toothName(t.n)}`}
      end={
        t.way === '' ? (
          <Badge tone="warning">اختر نوع القلع</Badge>
        ) : t.out ? null : (
          <Badge tone="outline">لم يُذكر كيف انتهى</Badge>
        )
      }
    >
      <Chips
        label="نوع القلع"
        options={['بسيط', 'جراحي']}
        value={t.way}
        onValue={(way) => {
          onTooth({ ...t, way: way as Way, how: way === 'جراحي' ? t.how : '' });
        }}
      />
      {t.way === 'جراحي' ? (
        <Chips
          label="ماذا احتاج؟"
          options={HOW}
          many
          value={t.how}
          onValue={(how) => {
            onTooth({ ...t, how });
          }}
        />
      ) : null}
      {stands === 'stays' ? null : (
        <Chips
          label="كيف انتهى؟"
          options={outs}
          value={t.out}
          onValue={(out) => {
            onTooth({ ...t, out: out as Out, root: false });
          }}
        />
      )}
      {stands === 'out' ? (
        <Line icon="info">سُجّل مقلوعًا. إن لم يُقلع فعلًا فاضغط «تراجع عن «تم اليوم»» في الأسفل.</Line>
      ) : null}
      {t.out === 'بقيت قطعة من جذره' ? (
        t.root ? (
          <Callout tone="success">
            {`${stands ? 'سُجّلت «بقايا جذر» على المخطط' : 'تُسجَّل «بقايا جذر» على المخطط مع «تم اليوم»'}، وتُذكر في شرح الفم وفي نسخة المريض.`}
          </Callout>
        ) : (
          <Callout
            tone="warning"
            title="ليست على المخطط بعد"
            action={
              <Button
                size="sm"
                onClick={() => {
                  onTooth({ ...t, root: true });
                }}
              >
                {`سجّل «بقايا جذر» مكان ${String(t.n)}`}
              </Button>
            }
          >
            تسجيلها يذكّر بها كل طبيب، وينبّه قبل زرعة أو جسر في هذا المكان.
          </Callout>
        )
      ) : null}
      {t.out === 'لم يُقلع اليوم' ? (
        <Line icon="info">
          {stands
            ? 'لم يُقلع اليوم، وبقي قلعه مخططًا له. إن قُلع بعد ذلك فابدأ قلعه من صفحة الأسنان.'
            : 'يبقى قلعه مخططًا له، ولا يُحسب.'}
        </Line>
      ) : null}
    </Box>
  );
}

export function Operation({ s, onS }: { s: Surgery; onS: (s: Surgery, typing?: string) => void }) {
  return (
    <Box title={s.teeth.length > 1 ? 'العملية كلها' : 'العملية'}>
      <Chips
        label="التخدير"
        options={NUMB}
        many
        value={s.numb}
        onValue={(numb) => {
          onS({ ...s, numb });
        }}
      />
      <Chips
        label="المادة المخدرة"
        options={DRUGS}
        value={s.drug}
        onValue={(drug) => {
          onS({ ...s, drug });
        }}
      />
      <div className="c-inline">
        <div className="c-short">
          <DecimalField
            label="عدد الأمبولات"
            scale={1}
            min="0"
            max="20"
            value={s.carts}
            onValueChange={(carts) => {
              onS({ ...s, carts }, 'carts');
            }}
          />
        </div>
        <div className="c-short">
          <DecimalField
            label="عدد القطب"
            scale={0}
            min="0"
            max="40"
            value={s.sewn}
            onValueChange={(sewn) => {
              onS({ ...s, sewn }, 'sewn');
            }}
          />
        </div>
      </div>
      <Line icon="info">يُكتب عدد الأمبولات كما هو. لا يحسب النظام الحد الآمن للجرعة.</Line>
      {Number(s.sewn) > 0 ? (
        <>
          <Chips
            label="نوع القطب"
            options={['تذوب وحدها', 'تُزال']}
            value={s.thread}
            onValue={(thread) => {
              onS({
                ...s,
                thread: thread as Surgery['thread'],
                off: thread === 'تُزال' ? s.off || WEEK : '',
              });
            }}
          />
          {s.thread === 'تُزال' ? (
            <div className="c-short">
              <DatePicker
                label="يوم إزالتها"
                min="2027-01-06"
                value={dashed(s.off || undefined)}
                onValueChange={(v) => {
                  onS({ ...s, off: slashed(v) });
                }}
              />
            </div>
          ) : null}
        </>
      ) : null}
      <Chips
        label="لإيقاف النزف"
        options={BLEED}
        many
        value={s.bleed}
        onValue={(bleed) => {
          onS({ ...s, bleed });
        }}
      />
      <Chips
        label="توقف النزف قبل المغادرة؟"
        options={['نعم', 'لا']}
        value={s.stopped}
        onValue={(stopped) => {
          onS({ ...s, stopped });
        }}
      />
      <Chips
        label="مضاعفات"
        options={HURT}
        many
        value={s.hurt}
        onValue={(hurt) => {
          onS({ ...s, hurt });
        }}
      />
      <Textarea
        label={s.hurt ? 'ماذا حدث، وماذا فعلت؟' : 'ملاحظات العملية'}
        rows={2}
        maxLength={500}
        value={s.words}
        onValueChange={(words) => {
          onS({ ...s, words }, 'words');
        }}
      />
    </Box>
  );
}
