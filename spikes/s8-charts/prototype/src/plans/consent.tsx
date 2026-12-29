// The dentist's side of a consent: starting it, paper, refusal, withdrawal, and reading it later.
import {
  Badge,
  Button,
  Callout,
  Checkbox,
  DatePicker,
  DocumentPreview,
  Radio,
  RadioGroup,
  Textarea,
} from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import { Ask, Box } from './ask.tsx';
import { ConsentPaper, NUMBER } from './consent-paper.tsx';
import { GENERAL_TEXT, PULL_TEXT, TEETH_WORDS } from './consent-text.ts';
import { Crumbs, Line, openCase, PatientHead } from './frame.tsx';

interface Need {
  id: string;
  name: string;
  words: string;
  kind: string;
}
const WORK: readonly Need[] = [
  { id: 'pull', name: 'قلع بسيط، 18', words: `قلع بسيط. ${TEETH_WORDS}`, kind: 'قلع' },
  {
    id: 'pull2',
    name: 'قلع بسيط، 28',
    words: 'قلع بسيط. السن 28: الرحى الثالثة العلوية اليسرى (ضرس العقل)',
    kind: 'قلع',
  },
  {
    id: 'root',
    name: 'معالجة لبّية لرحى، 46',
    words: 'معالجة لبّية لرحى. السن 46: الرحى الأولى السفلية اليمنى',
    kind: 'سحب عصب',
  },
  {
    id: 'implant',
    name: 'زرعة مع تاجها، 36',
    words: 'زرعة مع تاجها. السن 36: الرحى الأولى السفلية اليسرى',
    kind: 'زرع',
  },
];
const NONE = 'دون موافقة';
type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';
const TONE: Readonly<Record<string, Tone>> = {
  [NONE]: 'warning',
  'رفضها المريض': 'danger',
  'سُحبت الموافقة': 'danger',
  'مسودة عند المريض': 'info',
  'أُلغيت الموافقة': 'warning',
};
type StartCase =
  | 'start'
  | 'no-text'
  | 'paper'
  | 'paper-back'
  | 'refuse'
  | 'list'
  | 'withdraw'
  | 'cancel';

export function Consents({ id }: { id: StartCase }) {
  const [show, setShow] = useState<StartCase>(id);
  const [picked, setPicked] = useState<readonly string[]>([
    id === 'no-text' ? 'root' : ['withdraw', 'cancel'].includes(id) ? 'implant' : 'pull',
  ]);
  const [states, setStates] = useState<Readonly<Record<string, string>>>({
    pull: NONE,
    pull2: NONE,
    root: NONE,
    implant: 'وُقّعت 02/01/2027',
  });
  const [line, setLine] = useState('');
  const [text, setText] = useState('');
  const [day, setDay] = useState<string | null>('2027-01-12');
  const [sure, setSure] = useState(false);
  const [photo, setPhoto] = useState(false);
  const [instead, setInstead] = useState<string | null>(null);
  const [said, setSaid] = useState('');
  const close = () => {
    setShow('list');
  };
  const chosen = WORK.filter((w) => picked.includes(w.id));
  const names = chosen.map((w) => w.name).join('، و');
  const mark = (state: string, says: string) => {
    setStates({ ...states, ...Object.fromEntries(chosen.map((w) => [w.id, state])) });
    setSaid(says);
    setSure(false);
    setPhoto(false);
    setText('');
    close();
  };
  const kinds = [...new Set(chosen.map((w) => w.kind))];
  const missing = kinds.length === 1 && kinds[0] !== 'قلع';
  const several = kinds.length > 1;
  let ask: ReactNode = null;
  if (show === 'start' || show === 'no-text')
    ask = (
      <Ask
        title="موافقة جديدة"
        text="الأسماء والأسنان من سجل المريض، ولا تُكتب باليد."
        wide
        ok={
          missing && !instead
            ? 'اختر ما تستعمل'
            : missing && instead === 'paper'
              ? 'اطبعها للتوقيع على الورق'
              : missing && instead === 'write'
                ? 'افتح «نصوص الموافقات»'
                : 'سلّم الجهاز للمريض'
        }
        off={picked.length === 0 || several || (missing && !instead)}
        onOk={() => {
          if (missing && instead === 'paper') setShow('paper');
          else if (missing && instead === 'write') openCase('texts');
          else mark('مسودة عند المريض', 'سُلّم الجهاز للمريض. ترى شاشته في «عند المريض».');
        }}
        onClose={close}
      >
        <div role="group" aria-label="العلاجات">
          <h3>على ماذا يوافق؟</h3>
          {WORK.map((w) => (
            <Checkbox
              key={w.id}
              checked={picked.includes(w.id)}
              description={`نص «${w.kind}» · ${states[w.id] ?? NONE}`}
              onCheckedChange={(on) => {
                setPicked(on ? [...picked, w.id] : picked.filter((p) => p !== w.id));
                setInstead(null);
              }}
            >
              {w.name}
            </Checkbox>
          ))}
        </div>
        {several ? (
          <Callout tone="warning" title="لكل نوع موافقته">
            {`اخترت ${kinds.map((k) => `«${k}»`).join(' و')}. علاجات من نوع واحد تكفيها موافقة واحدة، ولكل نوع آخر موافقته.`}
          </Callout>
        ) : null}
        {missing && !several ? (
          <Callout tone="warning" title={`لا نص جاهز لنوع «${kinds[0] ?? ''}»`}>
            نص شفاء ينتظر مراجعة طبيب ومحامٍ، ولم تكتب العيادة نصها بعد.
          </Callout>
        ) : null}
        {missing && !several ? (
          <RadioGroup label="ماذا تستعمل؟" value={instead} onValueChange={setInstead}>
            <Radio value="general" description="نص العيادة، نسخة 1">
              الموافقة العامة
            </Radio>
            <Radio value="paper" description="ورقتكم المعتادة، وتُرفق صورتها">
              موافقة على الورق
            </Radio>
            <Radio value="write" description="يفتح «نصوص الموافقات»">
              اكتب نص العيادة لهذا النوع
            </Radio>
          </RadioGroup>
        ) : null}
        <Textarea
          label="سطر لهذا المريض"
          hint="اختياري. يقرؤه المريض ويُطبع مع الموافقة."
          maxLength={500}
          value={line}
          onValueChange={setLine}
        />
        {!missing && !several && picked.length > 0 ? (
          <Line icon="file-text">نص العيادة «قلع»، نسخة 3. لم تراجعه شفاء.</Line>
        ) : null}
        <div className="v-acts">
          {missing && instead === 'paper' ? null : (
            <Button
              size="sm"
              startIcon="printer"
              disabled={several || chosen.length === 0}
              onClick={() => {
                setShow('paper');
              }}
            >
              اطبعها للتوقيع على الورق
            </Button>
          )}
          <Button
            size="sm"
            disabled={chosen.length === 0}
            onClick={() => {
              setShow('refuse');
            }}
          >
            رفض المريض
          </Button>
        </div>
      </Ask>
    );
  if (show === 'paper')
    ask = (
      <Ask
        title="موافقة على الورق"
        text="تُطبع بسطور فارغة، يوقّعها المريض بيده، ثم ترفق صورتها."
        wide
        ok="اطبع"
        onOk={() => {
          setShow('paper-back');
        }}
        onClose={close}
      >
        <Callout title="الورقة أضمن حتى الآن">
          لم يُجب محامٍ بعد عن قيمة التوقيع على الشاشة في سوريا. إن خفت نزاعًا فاختر الورق.
        </Callout>
        <DocumentPreview label="ورقة الموافقة" size="a4" wide>
          <ConsentPaper
            state="empty"
            text={missing ? GENERAL_TEXT : PULL_TEXT}
            what={chosen.map((w) => w.words)}
            line={line}
          />
        </DocumentPreview>
      </Ask>
    );
  if (show === 'paper-back')
    ask = (
      <Ask
        title="أرفق الورقة الموقّعة"
        ok="احفظ الموافقة"
        off={!photo || !sure || !day}
        onOk={() => {
          mark('موقّعة على الورق', 'حُفظت الموافقة الموقّعة على الورق مع صورتها.');
        }}
        onClose={close}
      >
        <Button
          size="lg"
          startIcon={photo ? 'check' : 'upload'}
          onClick={() => {
            setPhoto(!photo);
          }}
        >
          {photo ? 'أُرفقت الصورة: موافقة.jpg' : 'صوّر الورقة أو اختر صورة'}
        </Button>
        <DatePicker label="يوم التوقيع" value={day} onValueChange={setDay} required />
        <Checkbox checked={sure} onCheckedChange={setSure}>
          {`رأيت الورقة موقّعة: ${names}`}
        </Checkbox>
      </Ask>
    );
  if (show === 'refuse')
    ask = (
      <Ask
        title="رفض المريض الموافقة"
        text={`${names}.`}
        ok="سجّل الرفض"
        onOk={() => {
          mark('رفضها المريض', 'سُجّل الرفض. يُذكّرك به البرنامج إن أنجزت العلاج.');
        }}
        onClose={close}
      >
        <Textarea
          label="ما قاله المريض"
          hint="اختياري."
          maxLength={500}
          value={text}
          onValueChange={setText}
        />
        <Checkbox checked={sure} onCheckedChange={setSure}>
          يوقّع المريض على رفضه أيضًا
        </Checkbox>
      </Ask>
    );
  if (show === 'withdraw' || show === 'cancel')
    ask = (
      <Ask
        title={show === 'withdraw' ? 'سحب المريض موافقته' : 'إلغاء الموافقة'}
        text={
          show === 'withdraw'
            ? `${names}. تبقى الموافقة ${NUMBER} محفوظة ويُكتب عليها أنها سُحبت.`
            : 'لخطأ في الورقة نفسها، كأن يوقّع مريض آخر. تبقى محفوظة ملغاة، ولا تغطي أي علاج.'
        }
        ok={show === 'withdraw' ? 'سجّل السحب' : 'ألغ الموافقة'}
        danger
        off={show === 'withdraw' ? !day : text.trim() === ''}
        onOk={() => {
          if (show === 'withdraw') mark('سُحبت الموافقة', 'سُجّل سحب الموافقة.');
          else mark('أُلغيت الموافقة', 'أُلغيت الموافقة. يحتاج العلاج موافقة جديدة.');
        }}
        onClose={close}
        no="رجوع"
      >
        {show === 'withdraw' ? (
          <DatePicker label="يوم السحب" value={day} onValueChange={setDay} required />
        ) : null}
        <Textarea
          label="السبب"
          required={show === 'cancel'}
          maxLength={500}
          value={text}
          onValueChange={setText}
        />
      </Ask>
    );
  return (
    <div className="v-visit">
      <Crumbs way={['دوري', 'الزيارة', 'مريض تجريبي']} />
      <PatientHead />
      <Box
        title="الموافقات"
        end={
          <Button
            size="sm"
            variant="primary"
            startIcon="plus"
            onClick={() => {
              setShow('start');
            }}
          >
            موافقة جديدة
          </Button>
        }
      >
        <ul className="b2-rows">
          {WORK.map((w) => (
            <li key={w.id} className="b2-row">
              <div className="b2-what">
                <b>{w.name}</b>
                <span className="b2-tags">
                  <Badge tone={TONE[states[w.id] ?? NONE] ?? 'success'}>
                    {states[w.id] ?? NONE}
                  </Badge>
                </span>
              </div>
              {TONE[states[w.id] ?? NONE] ? (
                <Button
                  size="sm"
                  onClick={() => {
                    setPicked([w.id]);
                    setShow('start');
                  }}
                >
                  {states[w.id] === NONE ? 'وقّع الآن' : 'موافقة جديدة'}
                </Button>
              ) : (
                <Button
                  size="sm"
                  onClick={() => {
                    openCase(states[w.id] === 'موقّعة على الورق' ? 'view-paper' : 'view');
                  }}
                >
                  افتحها
                </Button>
              )}
            </li>
          ))}
        </ul>
        {said ? (
          <div role="status">
            <Line icon="check" tone="good">
              {said}
            </Line>
          </div>
        ) : null}
      </Box>
      {ask}
    </div>
  );
}
