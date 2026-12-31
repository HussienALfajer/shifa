// The visit with what B-03a adds: the tab «الفحص», the line about the questions in the patient's head,
// and the page before an operation. One state runs through all of them, so a press leads on.
import { Badge, Button, Callout, Tab, TabList, TabPanel, Tabs } from '@shifa/ui';
import { useRef, useState } from 'react';
import { Box } from '../plans/ask.tsx';
import { Crumbs, Line } from '../plans/frame.tsx';
import { Questions } from './asking.tsx';
import { Before } from './before.tsx';
import { askedTone, askedWords, Head, type Reach } from './chips.tsx';
import { ExamPage, type ExamState } from './exam.tsx';
import {
  EMPTY,
  type Exam,
  foundWords,
  LAST_DAY,
  noteLines,
  OPEN,
  type PartId,
  REFUSED,
  REFUSED_DAY,
  settledIn,
} from './exam-model.ts';
import { Kept } from './kept.tsx';
import { askedOf, byRisk, type Care, lineOf, RISKS, TODAY } from './model.ts';
import type { Op } from './op.ts';
import { useSteps } from './steps.ts';

export type View = 'home' | 'questions' | 'exam' | 'teeth' | 'before';
export interface Scene {
  care: Care;
  view: View;
  reach?: Reach;
  doctor?: boolean;
  op?: Op;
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
export const PULL: Op = {
  kind: 'pull',
  done: false,
  tooth: '38',
  name: 'قلع جراحي',
  place: 'الرحى الثالثة السفلية اليسرى (ضرس العقل)',
  charge: '900 ل.ت',
  consent: 'signed',
  signed: '03/01/2027',
  teeth: [{ n: 38, reason: 'انطمار', film: '20/12/2026' }],
};

/** The dangers of the file, as the note keeps them. */
function riskLine(care: Care): string | undefined {
  const risks = byRisk(care.file).filter((i) => i.risk !== undefined || i.severe === true);
  return risks.length === 0
    ? undefined
    : `مخاطر في الملف: ${risks.map((i) => `${lineOf(i)}${i.risk ? ` (${RISKS[i.risk].word})` : ''}`).join('؛ ')}.`;
}

function Home({
  scene,
  care,
  exam,
  older,
  readOnly,
  onSame,
  onView,
}: {
  scene: Scene;
  care: Care;
  exam: Exam;
  /** The examination of a day without the network, taken into this visit. */
  older: boolean;
  readOnly: boolean;
  /** Takes the confirmation back that led here. */
  onSame: (() => void) | undefined;
  onView: (v: View) => void;
}) {
  const reach = scene.reach ?? 'online';
  const lines = noteLines(exam, care.child).length;
  const at = askedOf(care);
  const go =
    reach === 'hidden'
      ? 'لماذا؟'
      : readOnly
        ? 'اقرأ الإجابات'
        : at === 'today'
          ? 'اقرأها أو صحّحها'
          : at === 'known'
            ? 'هل تغيّر شيء؟'
            : 'اسأل الآن';
  return (
    <div className="c-two">
      <h2 className="sr-only">الفحص</h2>
      <Box
        title="أسئلة السلامة"
        end={
          reach === 'hidden' ? (
            <Badge tone="outline">غير متاحة بعد</Badge>
          ) : (
            <Badge tone={askedTone(care)}>{askedWords(care)}</Badge>
          )
        }
      >
        <p>
          ما قد يؤذي قبل قلع أو جراحة أو سحب عصب: أدوية، حساسية، أمراض. يسألها المساعد أو الطبيب.
        </p>
        <div className="v-acts">
          <Button
            variant={readOnly || at === 'today' || reach === 'hidden' ? 'secondary' : 'primary'}
            onClick={() => {
              onView('questions');
            }}
          >
            {go}
          </Button>
          {onSame && !readOnly ? (
            <Button variant="ghost" startIcon="restart" onClick={onSame}>
              تراجع عن التأكيد
            </Button>
          ) : null}
        </div>
      </Box>
      <Box
        title="فحص كامل"
        end={
          <Badge>{lines > 0 ? (readOnly ? 'مسجَّل' : 'بدأ') : readOnly ? 'لم يُجرَ' : 'لم يبدأ'}</Badge>
        }
      >
        <p>الوجه والعنق، الأنسجة الرخوة، الإطباق، مفصل الفك، تآكل الأسنان.</p>
        {older ? (
          <Line icon="wifi-slash">{`في هذه الزيارة أيضًا فحص ${REFUSED_DAY}، سُجّل دون اتصال`}</Line>
        ) : null}
        {scene.hasLast ? <Line icon="clock">{`آخر فحص في ${LAST_DAY}`}</Line> : null}
        {scene.waiting && !settledIn(exam, OPEN.place) ? (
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
            {readOnly ? 'اقرأ الفحص' : lines > 0 ? 'أكمل الفحص' : 'ابدأ الفحص'}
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
  readOnly,
  onOpen,
  onUndo,
}: {
  op: Op;
  kept: readonly string[];
  begun: boolean;
  readOnly: boolean;
  onOpen: (done: boolean) => void;
  onUndo: () => void;
}) {
  return (
    <div className="c-one">
      <h2 className="sr-only">الأسنان</h2>
      <Box title={`السن ${op.tooth}`}>
        <p className="text-caption text-text-muted">{op.place}</p>
        <div className="b2-row">
          <div className="b2-what">
            <b>{op.name}</b>
            <span className="b2-tags">
              <Badge tone={begun ? 'success' : 'info'}>
                {begun ? (op.done ? `أُنجز ${TODAY}` : `بدأ ${TODAY}`) : 'مخطط له'}
              </Badge>
              {kept.map((k) => (
                <Badge key={k} tone="warning">{`${op.done ? 'أُنجز' : 'بدأ'} ${k}`}</Badge>
              ))}
            </span>
          </div>
          {readOnly ? null : begun ? (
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
                {op.kind === 'pull' ? 'ابدأ القلع' : 'ابدأ سحب العصب'}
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
        <Line icon="info">
          {readOnly
            ? 'للقراءة فقط.'
            : begun
              ? 'هنا تفتح ورقة العمل نفسه: تُرسم في المجموعة الثانية.'
              : 'الضغطتان تفتحان الصفحة نفسها قبل العمل. مخطط الأسنان نفسه لا يتغير.'}
        </Line>
      </Box>
    </div>
  );
}

export function CareVisit({ scene }: { scene: Scene }) {
  const care = useSteps(scene.care);
  const exam = useSteps(scene.exam ?? EMPTY);
  const [view, setView] = useState<View>(scene.view);
  const [from, setFrom] = useState<View>(scene.view === 'questions' ? 'home' : scene.view);
  const [straight, setStraight] = useState(false);
  const [op, setOp] = useState(scene.op ?? PULL);
  const [kept, setKept] = useState<readonly string[]>([]);
  const [begun, setBegun] = useState(false);
  const [refused, setRefused] = useState(scene.refused ?? false);
  const [taken, setTaken] = useState(false);
  const [said, setSaid] = useState('');
  const reach = scene.reach ?? 'online';
  const state = scene.examState ?? 'open';
  const signed = state === 'signed';
  const readOnly = signed || state === 'read';
  const top = useRef<HTMLDivElement>(null);
  const go = (v: View) => {
    // What was done on a page is taken back on that page; a confirmation, wherever it led.
    if (v !== view) care.settle('same');
    setSaid('');
    setView(v);
    // Another page opens at its top, where its dangers are.
    top.current?.closest('.v-scroll')?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  };
  const ask = (changed: boolean) => {
    if (view === 'questions') return;
    setStraight(changed);
    setFrom(view);
    go('questions');
  };
  const c = care.now;
  return (
    <div className="v-visit" ref={top}>
      <Crumbs
        way={[
          'دوري',
          c.she ? 'مريضة تجريبية' : c.child ? 'طفل تجريبي' : 'مريض تجريبي',
          'الزيارة',
          ...(view === 'questions' ? ['أسئلة السلامة'] : view === 'exam' ? ['فحص كامل'] : []),
        ]}
      />
      <Head
        care={c}
        reach={reach}
        signed={signed}
        onQuestions={() => {
          ask(false);
        }}
      />
      {refused ? (
        <Kept
          onTake={() => {
            setRefused(false);
            setTaken(true);
            setSaid(`أُضيف فحص ${REFUSED_DAY} إلى زيارة اليوم، وحده وبيومه. فحص اليوم لم يتغير.`);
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
          go(v === 'teeth' ? 'teeth' : v === 'care' ? 'home' : view);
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
            <Home
              scene={scene}
              care={c}
              exam={exam.now}
              older={taken}
              readOnly={readOnly}
              onSame={care.top === 'same' ? care.undo : undefined}
              onView={(v) => {
                if (v === 'questions') ask(false);
                else go(v);
              }}
            />
          ) : null}
          {view === 'questions' ? (
            <Questions
              care={c}
              reach={readOnly ? 'read' : reach}
              doctor={scene.doctor ?? false}
              back={from === 'before' ? 'عد إلى ما قبل العمل' : 'عد إلى الزيارة'}
              straight={straight}
              onCare={care.put}
              onUndo={care.undo}
              onBack={() => {
                go(from);
              }}
            />
          ) : null}
          {view === 'exam' ? (
            <ExamPage
              exam={exam.now}
              onExam={exam.put}
              onUndo={exam.undo}
              risks={riskLine(c)}
              older={taken ? { day: REFUSED_DAY, lines: noteLines(REFUSED) } : undefined}
              state={state}
              milk={c.child}
              hasLast={scene.hasLast ?? false}
              waiting={scene.waiting ?? false}
              besideFirst={scene.beside ?? false}
              noteFirst={scene.note ?? false}
              {...(scene.only ? { only: scene.only } : {})}
              onBack={() => {
                go('home');
              }}
            />
          ) : null}
        </TabPanel>
        <TabPanel value="teeth" className="c-panel">
          {view === 'before' ? (
            <Before
              care={c}
              op={op}
              reach={reach}
              onSigned={() => {
                setOp({ ...op, consent: 'signed', signed: TODAY });
              }}
              onCare={care.put}
              onUndo={care.undo}
              onAsk={ask}
              onGo={(k) => {
                setKept(k);
                setBegun(true);
                go('teeth');
              }}
              onBack={() => {
                go('teeth');
              }}
            />
          ) : (
            <Teeth
              op={op}
              kept={kept}
              begun={begun}
              readOnly={readOnly}
              onOpen={(done) => {
                setOp({ ...op, done });
                go('before');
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
