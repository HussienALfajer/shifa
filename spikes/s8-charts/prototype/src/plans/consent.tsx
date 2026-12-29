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
import { Ask, Box, Pairs } from './ask.tsx';
import { ConsentPaper, NUMBER } from './consent-paper.tsx';
import { Crumbs, Line, PatientHead } from './frame.tsx';
import { DOCTOR } from './model.ts';

const WORK = [
  { id: 'pull', name: 'قلع بسيط، 18', kind: 'قلع', state: 'دون موافقة' },
  { id: 'root', name: 'معالجة لبّية لرحى، 46', kind: 'سحب عصب', state: 'دون موافقة' },
  { id: 'implant', name: 'زرعة مع تاجها، 36', kind: 'زرع', state: 'وُقّعت 02/01/2027' },
] as const;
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
  const [picked, setPicked] = useState<readonly string[]>([id === 'no-text' ? 'root' : 'pull']);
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
  const kinds = [...new Set(WORK.filter((w) => picked.includes(w.id)).map((w) => w.kind))];
  const missing = kinds.includes('سحب عصب');
  const several = kinds.length > 1;
  let ask: ReactNode = null;
  if (show === 'start' || show === 'no-text')
    ask = (
      <Ask
        title="موافقة جديدة"
        text="الأسماء والأسنان من سجل المريض، ولا تُكتب باليد."
        wide
        ok={missing && !instead ? 'اختر نصًا' : 'سلّم الجهاز للمريض'}
        off={picked.length === 0 || several || (missing && !instead)}
        onOk={() => {
          setSaid('سُلّم الجهاز للمريض. ترى شاشته في «عند المريض».');
          close();
        }}
        onClose={close}
      >
        <div role="group" aria-label="العلاجات">
          <h3>على ماذا يوافق؟</h3>
          {WORK.map((w) => (
            <Checkbox
              key={w.id}
              checked={picked.includes(w.id)}
              description={`نص «${w.kind}» · ${w.state}`}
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
          <Callout tone="warning" title="لكل نوع نصه">
            {`اخترت ${kinds.map((k) => `«${k}»`).join(' و')}. وقّع المريض على كل نوع وحده.`}
          </Callout>
        ) : null}
        {missing && !several ? (
          <Callout tone="warning" title="لا نص جاهز لسحب العصب">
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
          <Button
            size="sm"
            startIcon="printer"
            onClick={() => {
              setShow('paper');
            }}
          >
            اطبعها للتوقيع على الورق
          </Button>
          <Button
            size="sm"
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
          <ConsentPaper state="empty" />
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
          setSaid('حُفظت الموافقة الموقّعة على الورق مع صورتها.');
          close();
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
          {photo ? 'أُرفقت الصورة: موافقة-قلع.jpg' : 'صوّر الورقة أو اختر صورة'}
        </Button>
        <DatePicker label="يوم التوقيع" value={day} onValueChange={setDay} required />
        <Checkbox checked={sure} onCheckedChange={setSure}>
          رأيت الورقة موقّعة: قلع بسيط، السن 18
        </Checkbox>
      </Ask>
    );
  if (show === 'refuse')
    ask = (
      <Ask
        title="رفض المريض الموافقة"
        text="قلع بسيط، السن 18."
        ok="سجّل الرفض"
        onOk={() => {
          setSaid('سُجّل الرفض. يُذكّرك به البرنامج إن أنجزت العلاج.');
          close();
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
            ? `تبقى الموافقة ${NUMBER} محفوظة ويُكتب عليها أنها سُحبت.`
            : 'لخطأ في الورقة نفسها، كأن يوقّع مريض آخر. تبقى محفوظة ملغاة، ولا تغطي أي علاج.'
        }
        ok={show === 'withdraw' ? 'سجّل السحب' : 'ألغ الموافقة'}
        danger
        off={show === 'withdraw' ? !day : text.trim() === ''}
        onOk={() => {
          setSaid(show === 'withdraw' ? 'سُجّل سحب الموافقة.' : 'أُلغيت الموافقة.');
          close();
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
                  <Badge tone={w.state === 'دون موافقة' ? 'warning' : 'success'}>{w.state}</Badge>
                </span>
              </div>
              {w.state === 'دون موافقة' ? (
                <Button
                  size="sm"
                  onClick={() => {
                    setPicked([w.id]);
                    setShow('start');
                  }}
                >
                  وقّع الآن
                </Button>
              ) : (
                <Button size="sm">افتحها</Button>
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

const VIEW = {
  signed: ['موقّعة', 'success'],
  paper: ['موقّعة على الورق', 'success'],
  withdrawn: ['سُحبت الموافقة', 'danger'],
  cancelled: ['ملغاة', 'neutral'],
} as const;
export function ConsentView({ id }: { id: keyof typeof VIEW }) {
  const [sent, setSent] = useState(false);
  const live = id === 'signed' || id === 'paper';
  return (
    <div className="v-visit">
      <Crumbs way={['المرضى', 'مريض تجريبي', 'السجل', 'موافقة على قلع سن']} />
      <PatientHead />
      <div className="b2-plan">
        {id === 'paper' ? (
          <Box title="صورة الورقة الموقّعة">
            <div className="bc-photo" role="img" aria-label="صورة موافقة موقّعة باليد">
              <ConsentPaper state="signed" />
            </div>
          </Box>
        ) : (
          <DocumentPreview label="الموافقة الموقّعة" size="a4" wide>
            <ConsentPaper state={id} />
          </DocumentPreview>
        )}
        <Box title={`الموافقة ${NUMBER}`} end={<Badge tone={VIEW[id][1]}>{VIEW[id][0]}</Badge>}>
          <Pairs
            rows={[
              ['العلاج', 'قلع بسيط'],
              ['السن', '18'],
              ['وقّعها', 'المريض'],
              ['اليوم', '02/01/2027'],
              ['بحضور', DOCTOR],
              ...(live ? ([['تصلح حتى', '02/07/2027']] as const) : []),
            ]}
          />
          {id === 'withdrawn' ? (
            <Line icon="warning" tone="warn">
              سجّلت السحب د. سمر العلي في 10/01/2027. لا تغطي أي علاج بعد هذا اليوم.
            </Line>
          ) : null}
          {id === 'cancelled' ? (
            <Line icon="warning" tone="warn">
              ألغتها د. سمر العلي في 02/01/2027: وقّعها مريض آخر.
            </Line>
          ) : null}
          <div className="b2-acts">
            <Button startIcon="printer">اطبع نسخة</Button>
            {live ? (
              <Button
                startIcon={sent ? 'check' : 'phone'}
                disabled={sent}
                onClick={() => {
                  setSent(true);
                }}
              >
                {sent ? 'أُرسلت إلى المريض' : 'أرسلها إلى تطبيق المريض'}
              </Button>
            ) : null}
            {live ? <Button variant="ghost">سحب المريض موافقته</Button> : null}
            {live ? <Button variant="ghost">ألغها لخطأ فيها</Button> : null}
          </div>
        </Box>
      </div>
    </div>
  );
}
