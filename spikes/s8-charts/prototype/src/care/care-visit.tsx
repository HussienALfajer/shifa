// The visit with what B-03a adds: the tab «الفحص», the line about the questions in the patient's head,
// and the page before an operation. One state runs through all of them, so a press leads on.
import { Badge, Button, Callout, EmptyState, Tab, TabList, TabPanel, Tabs } from '@shifa/ui';
import { useState } from 'react';
import { Box } from '../plans/ask.tsx';
import { Crumbs, Line } from '../plans/frame.tsx';
import { Questions } from './asking.tsx';
import { Before, type Op } from './before.tsx';
import { askedWords, Head, type Reach } from './chips.tsx';
import { ExamPage, type ExamState } from './exam.tsx';
import {
  EMPTY,
  type Exam,
  foundWords,
  LAST_DAY,
  noteLines,
  OPEN,
  type PartId,
} from './exam-model.ts';
import { type Care, type Inr, TODAY } from './model.ts';

export type View = 'home' | 'questions' | 'exam' | 'teeth' | 'before';
export interface Scene {
  care: Care;
  view: View;
  reach?: Reach;
  doctor?: boolean;
  op?: Op;
  inr?: Inr;
  exam?: Exam;
  examState?: ExamState;
  hasLast?: boolean;
  waiting?: boolean;
  beside?: boolean;
  note?: boolean;
  only?: readonly PartId[];
  /** An examination written without the network, refused because its visit was signed elsewhere. */
  refused?: boolean;
}
const PULL: Op = {
  kind: 'pull',
  done: false,
  title: 'قبل قلع السن 38',
  place: 'الرحى الثالثة السفلية اليسرى (ضرس العقل) · سبب القلع: انطمار',
  consent: 'signed',
};

function Kept({ onTake, onDrop }: { onTake: () => void; onDrop: () => void }) {
  return (
    <section
      className="c-group border-status-warning-border bg-status-warning-bg"
      aria-label="لم يُرسل"
    >
      <b>فحص 02/01/2027 لم يُقبل: وُقّعت تلك الزيارة على جهاز آخر قبل أن يصل</b>
      <p>
        بقي محفوظًا على هذا الجهاز وحده. خذه إلى زيارة اليوم فيُكتب فيها بيومه الحقيقي و«سُجّل دون
        اتصال»، أو احذفه. يُحذف وحده في 01/02/2027، بعد 27 يومًا.
      </p>
      <div className="v-acts">
        <Button variant="primary" onClick={onTake}>
          خذه إلى زيارة اليوم
        </Button>
        <Button onClick={onDrop}>احذفه</Button>
      </div>
    </section>
  );
}

function Home({ scene, care, onView }: { scene: Scene; care: Care; onView: (v: View) => void }) {
  const reach = scene.reach ?? 'online';
  const lines = noteLines(scene.exam ?? EMPTY).length;
  const go =
    care.asked === 'today'
      ? 'اقرأها أو صحّحها'
      : care.asked === 'known'
        ? 'هل تغيّر شيء؟'
        : 'اسأل الآن';
  return (
    <div className="c-two">
      <Box
        title="أسئلة السلامة"
        end={
          reach === 'hidden' ? null : (
            <Badge
              tone={
                care.asked === 'today' ? 'success' : care.asked === 'known' ? 'neutral' : 'warning'
              }
            >
              {askedWords(care)}
            </Badge>
          )
        }
      >
        <p>
          ما قد يؤذي هذا المريض قبل قلع أو جراحة أو سحب عصب: أدوية، حساسية، أمراض. تسألها المساعدة
          أو الطبيب.
        </p>
        <div>
          <Button
            variant={care.asked === 'today' ? 'secondary' : 'primary'}
            onClick={() => {
              onView('questions');
            }}
          >
            {go}
          </Button>
        </div>
      </Box>
      <Box title="فحص كامل" end={<Badge tone="neutral">{lines > 0 ? 'بدأ' : 'لم يبدأ'}</Badge>}>
        <p>الوجه والعنق، الأنسجة الرخوة، الإطباق، مفصل الفك، تآكل الأسنان.</p>
        {scene.hasLast ? <Line icon="clock">{`آخر فحص في ${LAST_DAY}`}</Line> : null}
        {scene.waiting ? (
          <Line
            icon="warning"
            tone="warn"
          >{`ينتظر مراجعة: ${foundWords(OPEN.place, OPEN.f)}`}</Line>
        ) : null}
        <div>
          <Button
            onClick={() => {
              onView('exam');
            }}
          >
            {lines > 0 ? 'أكمل الفحص' : 'ابدأ الفحص'}
          </Button>
        </div>
      </Box>
    </div>
  );
}

function Teeth({
  op,
  kept,
  begun,
  onOpen,
  onUndo,
}: {
  op: Op;
  kept: readonly string[];
  begun: boolean;
  onOpen: (done: boolean) => void;
  onUndo: () => void;
}) {
  const pull = op.kind === 'pull';
  return (
    <div className="c-one">
      <Box title={pull ? 'السن 38' : 'السن 46'}>
        <p className="text-caption text-text-muted">{op.place}</p>
        <div className="b2-row">
          <div className="b2-what">
            <b>{pull ? 'قلع' : 'معالجة لبّية'}</b>
            <span className="b2-tags">
              <Badge tone={begun ? 'success' : 'info'}>
                {begun ? (op.done ? `أُنجز ${TODAY}` : `بدأ ${TODAY}`) : 'مخطط له'}
              </Badge>
              {kept.map((k) => (
                <Badge key={k} tone="warning">{`${op.done ? 'أُنجز' : 'بدأ'} ${k}`}</Badge>
              ))}
            </span>
          </div>
          {begun ? (
            <Button startIcon="restart" onClick={onUndo}>
              تراجع
            </Button>
          ) : (
            <div className="v-acts">
              <Button
                variant="primary"
                onClick={() => {
                  onOpen(false);
                }}
              >
                {pull ? 'ابدأ القلع' : 'ابدأ سحب العصب'}
              </Button>
              <Button
                startIcon="check"
                onClick={() => {
                  onOpen(true);
                }}
              >
                تم اليوم
              </Button>
            </div>
          )}
        </div>
        {begun ? (
          <Line icon="info">هنا تفتح ورقة العمل نفسه: تُرسم في المجموعة الثانية.</Line>
        ) : (
          <Line icon="info">
            الضغطتان تفتحان الصفحة نفسها قبل العمل. مخطط الأسنان نفسه لا يتغير.
          </Line>
        )}
      </Box>
    </div>
  );
}

export function CareVisit({ scene }: { scene: Scene }) {
  const [care, setCare] = useState(scene.care);
  const [view, setView] = useState<View>(scene.view);
  const [from, setFrom] = useState<View>(scene.view === 'questions' ? 'home' : scene.view);
  const [op, setOp] = useState(scene.op ?? PULL);
  const [inr, setInr] = useState(scene.inr);
  const [kept, setKept] = useState<readonly string[]>([]);
  const [begun, setBegun] = useState(false);
  const [refused, setRefused] = useState(scene.refused ?? false);
  const [exam, setExam] = useState(scene.exam ?? EMPTY);
  const [said, setSaid] = useState('');
  const reach = scene.reach ?? 'online';
  const state = scene.examState ?? 'open';
  const signed = state === 'signed';
  const ask = () => {
    setFrom(view);
    setView('questions');
  };
  const back = from === 'before' ? 'عد إلى ما قبل العمل' : 'عد إلى الزيارة';
  return (
    <div className="v-visit">
      <Crumbs
        way={[
          'دوري',
          care.she ? 'مريضة تجريبية' : care.child ? 'طفل تجريبي' : 'مريض تجريبي',
          'الزيارة',
          ...(view === 'questions' ? ['أسئلة السلامة'] : view === 'exam' ? ['فحص كامل'] : []),
        ]}
      />
      <Head care={care} reach={reach} signed={signed} onQuestions={ask} />
      {refused ? (
        <Kept
          onTake={() => {
            setRefused(false);
            setExam({ looks: { floor: { s: 'well' }, lips: { s: 'well' } }, said: {} });
            setSaid('نُقل فحص 02/01/2027 إلى زيارة اليوم، بيومه و«سُجّل دون اتصال».');
            setView('home');
          }}
          onDrop={() => {
            setRefused(false);
            setSaid('حُذف الفحص عن هذا الجهاز.');
          }}
        />
      ) : null}
      {said ? <Callout tone="success">{said}</Callout> : null}
      <Tabs
        value={['teeth', 'before'].includes(view) ? 'teeth' : 'care'}
        onValueChange={(v) => {
          setView(v === 'teeth' ? 'teeth' : v === 'care' ? 'home' : view);
        }}
      >
        <TabList aria-label="أقسام الزيارة">
          <Tab value="note" disabled>
            الملاحظة
          </Tab>
          <Tab value="care">الفحص</Tab>
          <Tab value="teeth">الأسنان</Tab>
          <Tab value="plans" disabled>
            الخطط
          </Tab>
        </TabList>
        <TabPanel value="care" className="c-panel">
          {view === 'home' ? (
            <Home scene={{ ...scene, exam }} care={care} onView={setView} />
          ) : null}
          {view === 'questions' ? (
            <Questions
              care={care}
              reach={signed ? 'read' : reach}
              doctor={scene.doctor ?? false}
              back={back}
              onCare={setCare}
              onBack={() => {
                setView(from === 'questions' ? 'home' : from);
              }}
            />
          ) : null}
          {view === 'exam' ? (
            <ExamPage
              exam={exam}
              onExam={setExam}
              state={state}
              milk={care.child}
              hasLast={scene.hasLast ?? false}
              waiting={scene.waiting ?? false}
              besideFirst={scene.beside ?? false}
              noteFirst={scene.note ?? false}
              {...(scene.only ? { only: scene.only } : {})}
              onBack={() => {
                setView('home');
              }}
            />
          ) : null}
        </TabPanel>
        <TabPanel value="teeth" className="c-panel">
          {view === 'before' ? (
            <Before
              care={care}
              op={op}
              reach={reach}
              inr={inr}
              onInr={setInr}
              onSigned={() => {
                setOp({ ...op, consent: 'signed', signed: TODAY });
              }}
              onCare={setCare}
              onAsk={ask}
              onGo={(k) => {
                setKept(k);
                setBegun(true);
                setView('teeth');
              }}
              onBack={() => {
                setView('teeth');
              }}
            />
          ) : (
            <Teeth
              op={op}
              kept={kept}
              begun={begun}
              onOpen={(done) => {
                setOp({ ...op, done });
                setView('before');
              }}
              onUndo={() => {
                setBegun(false);
                setKept([]);
              }}
            />
          )}
        </TabPanel>
      </Tabs>
    </div>
  );
}

/** What is there before anything is there, or when it cannot be shown. */
export function Bare({ id }: { id: 'loading' | 'error' | 'denied' }) {
  return (
    <div className="v-visit">
      <Crumbs way={['دوري', 'مريض تجريبي', 'الزيارة', 'الفحص']} />
      {id === 'loading' ? (
        <div className="c-wait-boxes" role="status">
          <span className="sr-only">يُفتح الفحص</span>
          <i />
          <i />
          <i />
        </div>
      ) : id === 'error' ? (
        <Callout
          tone="danger"
          title="تعذّر فتح أسئلة السلامة والفحص"
          action={<Button size="sm">إعادة المحاولة</Button>}
        >
          ما سُجّل من قبل محفوظ ولم يتغير. بقية الزيارة تعمل، والتنبيهات في الأعلى كما هي.
        </Callout>
      ) : (
        <EmptyState
          icon="eye-slash"
          title="محتوى الفحص للطبيب والمساعدة"
          description="لا تشمل صلاحياتك قراءة الملاحظات السريرية. يغيّر ذلك صاحب العيادة من شاشة الفريق."
        />
      )}
    </div>
  );
}
