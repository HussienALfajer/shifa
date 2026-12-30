// Where else a begun treatment, open stitches and a piece of root are seen: the patient's file, what
// the patient reads, the tooth years later, and the question at signing.
import { Badge, Button, Callout, Radio, RadioGroup } from '@shifa/ui';
import { useState } from 'react';
import { Ask, Box } from '../plans/ask.tsx';
import { Crumbs, Line, openCase, PatientHead } from '../plans/frame.tsx';
import { Chips } from './field.tsx';

export function FileWaits() {
  const [out, setOut] = useState(false);
  return (
    <div className="v-visit">
      <Crumbs way={['المرضى', 'مريض تجريبي', 'السجل السريري']} />
      <PatientHead />
      <div className="c-two">
        <h2 className="sr-only">السجل السريري</h2>
        <Box title="سحب العصب" end={<Badge tone="warning">لم يكتمل</Badge>}>
          <p>
            <b>السن 46: لم يكتمل منذ 44 يومًا</b>
          </p>
          <p className="text-caption text-text-muted">
            جلسة واحدة في 22/11/2026، د. باسل الخطيب. تُرك على حشوة مؤقتة. لا موعد قادم.
          </p>
          <div className="v-acts">
            <Button
              size="sm"
              onClick={() => {
                openCase('canal-late');
              }}
            >
              افتح العلاج
            </Button>
            <Button size="sm" startIcon="calendar-plus">
              احجز الجلسة القادمة
            </Button>
          </div>
        </Box>
        <Box
          title="القطب"
          end={<Badge tone={out ? 'success' : 'warning'}>{out ? 'أُزيلت' : 'ما زالت موجودة'}</Badge>}
        >
          <p>
            <b>{out ? 'أُزيلت القطب اليوم' : 'مكان السن 38: عددها 3'}</b>
          </p>
          <p className="text-caption text-text-muted">
            {out
              ? 'سجّلتها د. سمر العلي في زيارة اليوم.'
              : 'وُضعت في 05/01/2027، وموعد إزالتها في 12/01/2027.'}
          </p>
          <div>
            {out ? (
              <Button
                size="sm"
                variant="ghost"
                startIcon="restart"
                onClick={() => {
                  setOut(false);
                }}
              >
                تراجع
              </Button>
            ) : (
              <Button
                size="sm"
                startIcon="check"
                onClick={() => {
                  setOut(true);
                }}
              >
                أزيلت القطب
              </Button>
            )}
          </div>
        </Box>
        <Box title="بقايا جذر" end={<Badge tone="warning">في الفم</Badge>}>
          <p>
            <b>مكان السن 38</b>
          </p>
          <p className="text-caption text-text-muted">بقيت بعد القلع في 05/01/2027.</p>
          <div>
            <Button
              size="sm"
              onClick={() => {
                openCase('root-piece');
              }}
            >
              افتح مكان السن
            </Button>
          </div>
        </Box>
      </div>
    </div>
  );
}

/** A piece of root months later: planned to come out, taken out, or named before an implant. */
export function RootPiece({ implant = false }: { implant?: boolean }) {
  const [state, setState] = useState<'there' | 'planned' | 'out'>('there');
  const [asks, setAsks] = useState(implant);
  return (
    <div className="v-visit">
      <Crumbs way={['دوري', 'مريض تجريبي', 'الزيارة', 'الأسنان']} />
      <PatientHead />
      <div className="c-one">
        <h2 className="sr-only">الأسنان</h2>
        <Box title="مكان السن 38" end={<Badge>مقلوع 05/01/2027</Badge>}>
          <div className="b2-row">
            <div className="b2-what">
              <b>بقايا جذر</b>
              <span className="b2-tags">
                <Badge
                  tone={state === 'out' ? 'success' : state === 'planned' ? 'info' : 'warning'}
                >
                  {state === 'out'
                    ? 'أُخرجت اليوم'
                    : state === 'planned'
                      ? 'إخراجها مخطط له'
                      : 'باقية منذ 05/01/2027'}
                </Badge>
              </span>
            </div>
            <div className="v-acts">
              {state === 'there' ? (
                <Button
                  onClick={() => {
                    setState('planned');
                  }}
                >
                  خطّط لإخراجها
                </Button>
              ) : null}
              {state === 'planned' ? (
                <Button
                  variant="primary"
                  startIcon="check"
                  onClick={() => {
                    setState('out');
                  }}
                >
                  تم اليوم
                </Button>
              ) : null}
              {state === 'there' ? null : (
                <Button
                  variant="ghost"
                  startIcon="restart"
                  onClick={() => {
                    setState(state === 'out' ? 'planned' : 'there');
                  }}
                >
                  تراجع
                </Button>
              )}
            </div>
          </div>
          <Line icon="info">
            إخراجها قلع مثل غيره: له صفحته قبل العمل وموافقته وسعره. يبقى القلع الأول بيومه.
          </Line>
          {state === 'out' ? null : (
            <div>
              <Button
                size="sm"
                startIcon="plus"
                onClick={() => {
                  setAsks(true);
                }}
              >
                خطّط لزرعة هنا
              </Button>
            </div>
          )}
        </Box>
      </div>
      {asks ? (
        <Ask
          title="زرعة مكان السن 38"
          ok="خطّط للزرعة"
          onOk={() => {
            setAsks(false);
          }}
          onClose={() => {
            setAsks(false);
          }}
        >
          <Callout tone="warning" title="بقيت هنا قطعة من جذر السن 38">
            سُجّلت في 05/01/2027. تُخرج عادة قبل الزرعة أو معها. التخطيط ممكن، والقرار لك.
          </Callout>
        </Ask>
      ) : null}
    </div>
  );
}

/** Signing names what the note and the chart say differently, and stops nothing. */
export function SignAsk() {
  const [signed, setSigned] = useState(false);
  const [open, setOpen] = useState(true);
  return (
    <div className="v-visit">
      <Crumbs way={['دوري', 'مريض تجريبي', 'الزيارة']} />
      <PatientHead />
      <div className="c-one">
        <h2 className="sr-only">الزيارة</h2>
        {signed ? (
          <Callout tone="success" title="وُقّعت الزيارة">
            بقي السن 38 «مخططًا لقلعه» على المخطط، وملاحظة قلعه محفوظة مع الزيارة.
          </Callout>
        ) : (
          <Box title="زيارة اليوم">
            <p>ملاحظة قلع السن 38 مكتوبة، والسن ما زال على المخطط.</p>
            <div>
              <Button
                variant="primary"
                onClick={() => {
                  setOpen(true);
                }}
              >
                وقّع الزيارة
              </Button>
            </div>
          </Box>
        )}
      </div>
      {open && !signed ? (
        <Ask
          title="قبل التوقيع"
          text="هذا ما لا يتفق بين الملاحظة والمخطط. لا يمنعك من التوقيع."
          ok="وقّع كما هي"
          no="رجوع إلى الزيارة"
          onOk={() => {
            setSigned(true);
          }}
          onClose={() => {
            setOpen(false);
          }}
        >
          <Line icon="warning" tone="warn">
            كُتبت ملاحظة قلع للسن 38، ولم تضغط «تم اليوم». على المخطط ما زال موجودًا، ولم يُحسب قلعه.
          </Line>
          <div>
            <Button
              size="sm"
              onClick={() => {
                openCase('surgery-one');
              }}
            >
              افتح ملاحظة القلع
            </Button>
          </div>
        </Ask>
      ) : null}
    </div>
  );
}

/** What the patient reads of it, in the copy that the dentist sends. */
export function Copy() {
  const [which, setWhich] = useState('بدأ ولم يكتمل');
  const text: Readonly<Record<string, readonly [string, string]>> = {
    'بدأ ولم يكتمل': [
      'بدأنا سحب عصب هذا السن ولم ننتهِ بعد',
      'عليه الآن حشوة مؤقتة. لا بد من جلسة أخرى حتى لا يعود الألم أو الالتهاب.',
    ],
    اكتمل: [
      'انتهى سحب عصب هذا السن',
      'يحتاج عادة إلى حشوة دائمة أو تاج يحميه. اسأل طبيبك عن موعده.',
    ],
    'بقيت قطعة من جذر': [
      'قُلع هذا السن، وبقيت قطعة صغيرة من جذره',
      'سجّلناها في ملفك. أخبر بها أي طبيب أسنان تزوره. إن شعرت بألم أو تورم فاتصل بنا.',
    ],
  };
  const [title, body] = text[which] ?? ['', ''];
  return (
    <div className="v-visit">
      <Crumbs way={['ما يقرؤه المريض في نسخته']} />
      <div className="c-one">
        <h2 className="sr-only">نسخة المريض</h2>
        <Chips
          label="للمعاينة: حالة السن"
          options={Object.keys(text)}
          value={which}
          onValue={(v) => {
            if (v) setWhich(v);
          }}
        />
        <div className="k-phone">
          <Box title="السن 46">
            <p>
              <b>{title}</b>
            </p>
            <p>{body}</p>
          </Box>
        </div>
        <Line icon="info">لا تُذكر للمريض أسماء القنوات ولا أطوالها ولا نتائج الاختبارات.</Line>
        <Line icon="info">
          بدء العلاج أو اكتماله يظهر للطبيب «تغيّر الفم بعد الإرسال»، فيرسل نسخة جديدة إن أراد.
        </Line>
      </div>
    </div>
  );
}

/** Two open treatments on one tooth, after two files were joined. */
export function TwoOpen() {
  const [keep, setKeep] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  return (
    <div className="v-visit">
      <Crumbs way={['دوري', 'مريض تجريبي', 'الزيارة', 'الأسنان']} />
      <PatientHead />
      <div className="c-one">
        <h2 className="sr-only">الأسنان</h2>
        {done ? (
          <Callout tone="success" title="بقي علاج واحد مفتوح للسن 46">
            أُوقف الآخر، وكل ما كُتب فيه باقٍ للقراءة في تاريخ السن.
          </Callout>
        ) : (
          <Box title="للسن 46 علاجان مفتوحان" end={<Badge tone="warning">بعد دمج ملفين</Badge>}>
            <RadioGroup label="أيهما تتابع؟" value={keep} onValueChange={setKeep}>
              <Radio value="a" description="جلسة في 22/12/2026، 3 قنوات بأطوالها">
                علاج د. باسل الخطيب
              </Radio>
              <Radio value="b" description="جلسة في 10/11/2026، قناة واحدة دون طول">
                علاج د. نور الأحمد
              </Radio>
            </RadioGroup>
            <div>
              <Button
                variant="primary"
                disabled={keep === null}
                onClick={() => {
                  setDone(true);
                }}
              >
                تابع هذا، وأوقف الآخر
              </Button>
            </div>
            <Line icon="info">لا يُنقل شيء من علاج إلى آخر وحده.</Line>
          </Box>
        )}
      </div>
    </div>
  );
}
