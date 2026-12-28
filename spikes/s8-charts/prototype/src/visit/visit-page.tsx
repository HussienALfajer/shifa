// The drawings of B-01a: the mouth inside the visit, with every state it can be in. The bar on top
// belongs to the drawing, not to the product.
import { Button, SegmentedControl, Select } from '@shifa/ui';
import { useState } from 'react';
import { AppPage } from './app-page.tsx';
import {
  assistantMouth,
  changedMouth,
  conflictMouth,
  emptyMouth,
  mixedMouth,
  primaryMouth,
  recordsMouth,
  waitingMouth,
} from './examples.ts';
import { PaperMarks } from './print.tsx';
import { type Case, Visit } from './visit.tsx';

const CASES: readonly Case[] = [
  { id: 'records', name: 'زيارة مفتوحة، للمريض سجلات سابقة', start: recordsMouth },
  { id: 'empty', name: 'مريض جديد، لا شيء مسجّل', start: emptyMouth, patient: 'new' },
  { id: 'mixed', name: 'طفل، أسنان مختلطة', start: mixedMouth, patient: 'child' },
  { id: 'primary', name: 'طفل صغير، أسنان لبنية', start: primaryMouth, patient: 'toddler' },
  { id: 'offline', name: 'انقطعت الشبكة أثناء الزيارة', start: waitingMouth },
  { id: 'conflict', name: 'سجّل اثنان على السن نفسه', start: conflictMouth },
  { id: 'assistant', name: 'المساعدة تسجّل بإذن', start: assistantMouth },
  { id: 'signed', name: 'زيارة موقّعة، لم يُرسل المخطط', start: recordsMouth },
  { id: 'sent', name: 'أُرسل المخطط وفتحه المريض', start: recordsMouth },
  { id: 'changed', name: 'تغيّر الفم بعد الإرسال', start: changedMouth },
  { id: 'no-account', name: 'المريض بلا حساب في التطبيق', start: recordsMouth },
  { id: 'withdrawn', name: 'سُحب المخطط من المريض', start: recordsMouth },
  { id: 'other', name: 'طبيب من اختصاص آخر يقرأ', start: recordsMouth },
  { id: 'chart', name: 'الأسنان في ملف المريض', start: recordsMouth },
  { id: 'chart-empty', name: 'ملف مريض بلا سجلات أسنان', start: emptyMouth, patient: 'new' },
  { id: 'lapsed', name: 'العيادة بلا مخطط الأسنان', start: recordsMouth },
  { id: 'loading', name: 'يُفتح المخطط', start: emptyMouth },
  { id: 'error', name: 'تعذّر فتح المخطط', start: emptyMouth },
  { id: 'denied', name: 'لا يحق له رؤية المخطط', start: emptyMouth, patient: 'new' },
];
function solidWorks(): boolean {
  try {
    return document.createElement('canvas').getContext('webgl2') !== null;
  } catch {
    return false;
  }
}
/** `#case=signed&flat` opens one state directly, for a picture of it. */
const asked = new URLSearchParams(location.hash.slice(1));
type Size = 'laptop' | 'tablet' | 'phone';
export function VisitPage({
  theme,
  onTheme,
}: {
  theme: 'light' | 'dark';
  onTheme: (t: 'light' | 'dark') => void;
}) {
  const [works] = useState(solidWorks);
  const [app, setApp] = useState(asked.get('case')?.startsWith('app-') === true);
  const [id, setId] = useState(asked.get('case') ?? 'records');
  const [turn, setTurn] = useState(0);
  const [flat, setFlat] = useState(!works || asked.has('flat'));
  const [size, setSize] = useState<Size>(() =>
    window.innerWidth < 640 ? 'phone' : window.innerWidth < 1000 ? 'tablet' : 'laptop',
  );
  const real = window.innerWidth < 1000;
  const found = CASES.find((c) => c.id === id) ?? CASES[0];
  if (!found) return null;
  if (app)
    return (
      <AppPage
        first={asked.get('case')?.startsWith('app-') ? asked.get('case') : null}
        theme={theme}
        onTheme={onTheme}
        onClinic={() => {
          setApp(false);
        }}
      />
    );
  return (
    <div className="v-demo bg-bg-app text-text-default">
      <PaperMarks />
      <header className="v-demo-bar" aria-label="للمعاينة فقط">
        <Button
          onClick={() => {
            setApp(true);
          }}
        >
          تطبيق المريض
        </Button>
        <div className="v-demo-case">
          <Select
            label="للمعاينة فقط: اختر الحالة"
            items={CASES.map((c) => ({ value: c.id, label: c.name }))}
            value={id}
            onValueChange={(v) => {
              setId(v ?? 'records');
              setTurn(turn + 1);
            }}
          />
        </div>
        <SegmentedControl
          aria-label="شكل الرسم"
          items={[
            { value: 'solid', label: 'مجسّم' },
            { value: 'flat', label: 'مسطّح (جهاز ضعيف)' },
          ]}
          value={flat ? 'flat' : 'solid'}
          onValueChange={(v) => {
            if (works) setFlat(v === 'flat');
          }}
        />
        {real ? null : (
          <SegmentedControl
            aria-label="الجهاز"
            items={[
              { value: 'laptop', label: 'حاسوب' },
              { value: 'tablet', label: 'لوحي' },
              { value: 'phone', label: 'هاتف' },
            ]}
            value={size}
            onValueChange={(v) => {
              setSize(v as Size);
            }}
          />
        )}
        <SegmentedControl
          aria-label="المظهر"
          items={[
            { value: 'light', label: 'فاتح' },
            { value: 'dark', label: 'داكن' },
          ]}
          value={theme}
          onValueChange={(v) => {
            onTheme(v as 'light' | 'dark');
          }}
        />
        <Button
          variant="ghost"
          onClick={() => {
            setTurn(turn + 1);
          }}
        >
          ابدأ من جديد
        </Button>
      </header>
      <div className="v-frame" data-size={real ? 'real' : size}>
        <div className="v-scroll">
          <Visit
            key={`${id}${String(turn)}`}
            found={found}
            flat={flat}
            compact={size === 'phone'}
          />
        </div>
      </div>
    </div>
  );
}
