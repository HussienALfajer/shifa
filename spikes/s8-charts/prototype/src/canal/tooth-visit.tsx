// The visit with what B-03b and B-03c add to the tab «الأسنان»: tests, the canals, the operation. One
// state runs through them, and the page before the work (B-03a) stands between.
import { Button, Callout, Tab, TabList, TabPanel, Tabs } from '@shifa/ui';
import { useRef, useState } from 'react';
import { Before } from '../care/before.tsx';
import { Head } from '../care/chips.tsx';
import type { Care } from '../care/model.ts';
import type { Op } from '../care/op.ts';
import { type Steps, useSteps } from '../care/steps.ts';
import { Box } from '../plans/ask.tsx';
import { Crumbs, Line } from '../plans/frame.tsx';
import type { Money } from './asks.tsx';
import type { Shown } from './canal-asks.tsx';
import { CanalPage } from './canal-page.tsx';
import { SafetyLine, Stitches } from './later.tsx';
import { finished, PLANNED, reopened, START, stands, type Work } from './model.ts';
import type { Notice } from './notices.tsx';
import { CANAL, CanalTooth, CutRows, cutOf, other, pullOf, signedFor } from './ops.tsx';
import { OtherSurgery } from './other-surgery.tsx';
import {
  doneToday,
  going,
  type Surgery,
  surgery,
  teethWords,
  title,
  tooth,
  undone,
  type Way,
} from './surgery-model.ts';
import { SurgeryPage } from './surgery-page.tsx';
import { TestsPage } from './tests.tsx';
import { NO_TESTS, type Tests, testLines } from './tests-model.ts';
import { Unlinked } from './unlinked.tsx';

type View = 'teeth' | 'tests' | 'before' | 'canal' | 'other' | 'surgery';
export interface ToothScene {
  care: Care;
  view: View;
  work?: Work;
  tests?: Tests;
  money?: Money;
  notices?: readonly Notice[];
  reads?: 'signed' | 'other';
  unlinked?: boolean;
  /** Stitches of an earlier visit are still in. */
  stitches?: boolean;
  op?: Op;
  surgery?: Surgery;
  charged?: Way;
  first?: Shown;
}
export function ToothVisit({ scene }: { scene: ToothScene }) {
  const care = useSteps(scene.care);
  const work = useSteps(scene.work ?? PLANNED);
  const tests = useSteps(scene.tests ?? NO_TESTS);
  // Each operation has its own note: one never writes on another's teeth.
  const cuts = useSteps<readonly Surgery[]>(scene.surgery ? [scene.surgery] : []);
  const [at, setAt] = useState(0);
  const [page, setView] = useState<View>(scene.view);
  const [op, setOp] = useState(scene.op ?? CANAL);
  const [money, setMoney] = useState<Money>(scene.money ?? 'plan');
  const notices = scene.notices ?? [];
  /** The lines each page has added to the visit's note. */
  const [noted, setNoted] = useState<Readonly<Record<string, string>>>({});
  const [marks, setMarks] = useState<readonly string[]>(['قبل العلاج', 'قياس الطول', '']);
  const [out, setOut] = useState(false);
  const [signedTeeth, setSignedTeeth] = useState<readonly number[]>([]);
  const [unlinked, setUnlinked] = useState(scene.unlinked ?? false);
  const [said, setSaid] = useState('');
  const [first, setFirst] = useState(scene.first);
  const top = useRef<HTMLDivElement>(null);
  const w = work.now;
  // Taken back to «planned»: there is no treatment to stand on.
  const view = page === 'canal' && w.phase === 'none' ? 'teeth' : page;
  const go = (v: View, words = '') => {
    if (v !== view) {
      care.settle('');
      work.settle('');
      tests.settle('');
      cuts.settle('');
    }
    setFirst(undefined);
    setSaid(words);
    setView(v);
    top.current?.closest('.v-scroll')?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  };
  const open = (next: Op) => {
    setOp(next);
    go('before');
  };
  const questions = () => {
    setSaid('هنا تفتح أسئلة السلامة، كما اعتمدتها في المجموعة الأولى.');
  };
  const openCut = (i: number) => {
    setAt(i);
    go('surgery');
  };
  const addCut = (s: Surgery, words: string) => {
    cuts.put([...cuts.now, s]);
    setAt(cuts.now.length);
    go('surgery', words);
  };
  const c = care.now;
  const cut = cuts.now[at];
  const cutSteps: Steps<Surgery> | undefined = cut && {
    ...cuts,
    now: cut,
    put: (next, typing) => {
      cuts.put(
        cuts.now.map((x, i) => (i === at ? next : x)),
        typing,
      );
    },
  };
  const live = stands(w);
  const offline = notices.includes('offline');
  const acts = scene.reads === undefined;
  const lines = testLines(tests.now);
  const planned = [38, 48].filter((n) => cutOf(cuts.now, n) < 0 && !(scene.stitches && n === 38));
  return (
    <div className="v-visit" ref={top}>
      <Crumbs
        way={[
          'دوري',
          c.child ? 'طفل تجريبي' : 'مريض تجريبي',
          'الزيارة',
          'الأسنان',
          ...(view === 'tests' ? ['اختبارات العصب'] : view === 'canal' ? ['سحب العصب'] : []),
        ]}
      />
      <Head
        care={c}
        reach={offline ? 'offline' : scene.reads ? 'read' : 'online'}
        signed={scene.reads === 'signed'}
        onQuestions={questions}
      />
      {unlinked ? (
        <Unlinked
          onTake={() => {
            setUnlinked(false);
            setSaid('رُبطت الجلسة بعلاج السن 46، بيومها 03/01/2027 و«سُجّلت دون اتصال».');
          }}
          onDrop={() => {
            setUnlinked(false);
            setSaid('حُذفت الجلسة عن هذا الجهاز.');
          }}
        />
      ) : null}
      {said ? <Callout tone="success">{said}</Callout> : null}
      <Tabs
        value="teeth"
        onValueChange={(v) => {
          if (v === 'teeth') go('teeth');
        }}
      >
        <TabList aria-label="أقسام الزيارة">
          <Tab value="note" disabled>
            الملاحظة
          </Tab>
          <Tab value="care" disabled>
            الفحص
          </Tab>
          <Tab value="teeth">الأسنان</Tab>
          <Tab value="plans" disabled>
            الخطط
          </Tab>
        </TabList>
        <TabPanel value="teeth" className="c-panel">
          {view === 'teeth' ? (
            <div className="c-one">
              <h2 className="sr-only">الأسنان</h2>
              {scene.stitches ? (
                <Stitches
                  signer="سجّلتها د. سمر العلي في هذه الزيارة. تستطيع التراجع حتى التوقيع."
                  out={out}
                  onOut={setOut}
                />
              ) : null}
              <CanalTooth
                work={w}
                acts={acts}
                late={notices.includes('late')}
                onOpen={() => {
                  go('canal');
                }}
                onStart={(done) => {
                  open({ ...CANAL, done });
                }}
                onFinish={() => {
                  go('canal');
                  setFirst({ what: 'finish' });
                }}
                onBack={() => {
                  const next = reopened(w);
                  work.put(next);
                  work.settle('');
                  setSaid(
                    next.phase === 'none'
                      ? 'تراجعت: عاد سحب عصب السن 46 مخططًا له، ولم يبقَ شيء في الحساب.'
                      : 'تراجعت: عاد سحب عصب السن 46 «بدأ ولم يكتمل».',
                  );
                }}
                onTests={() => {
                  go('tests');
                }}
              />
              <CutRows
                cuts={cuts.now}
                gone={scene.stitches ? [38] : []}
                acts={acts}
                onStart={(n, done) => {
                  open(pullOf(n, planned, signedTeeth, done));
                }}
                onOpen={openCut}
                onUndo={(i) => {
                  cuts.put(cuts.now.map((x, k) => (k === i ? undone(x) : x)));
                  cuts.settle('');
                  const was = cuts.now[i];
                  setSaid(
                    `تراجعت عن قلع ${was ? teethWords(going(was)) : ''}. بقيت الملاحظة مفتوحة، ولم يُحسب شيء.`,
                  );
                }}
              />
              {acts ? (
                <div className="v-acts">
                  <Button
                    startIcon="plus"
                    onClick={() => {
                      go('other');
                    }}
                  >
                    جراحة أخرى
                  </Button>
                  <Line icon="info">خراج، قطع ذروة، خزعة: ما ليس له علامة على المخطط.</Line>
                </div>
              ) : null}
            </div>
          ) : null}
          {view === 'tests' ? (
            <TestsPage
              steps={tests}
              reads={scene.reads}
              offline={offline}
              noted={noted['tests']}
              onNoted={(words) => {
                setNoted({ ...noted, tests: words });
              }}
              canStart={!live && acts}
              onStart={() => {
                open(CANAL);
              }}
              onBack={() => {
                go('teeth');
              }}
            />
          ) : null}
          {view === 'other' ? (
            <OtherSurgery
              onGo={(chosen) => {
                open(other(chosen));
              }}
              onBack={() => {
                go('teeth');
              }}
            />
          ) : null}
          {view === 'before' ? (
            <Before
              care={c}
              op={op}
              reach={offline ? 'offline' : 'online'}
              onSigned={(teeth) => {
                setOp(signedFor(op, teeth));
                setSignedTeeth([...signedTeeth, ...teeth]);
              }}
              onCare={care.put}
              onUndo={care.undo}
              onAsk={questions}
              onGo={(kept, teeth) => {
                const with_ = kept.length > 0 ? `، وحُفظ معه: ${kept.join('، و')}` : '';
                if (op.kind === 'canal') {
                  if (op.done) {
                    work.put(finished({ ...START, bare: true }));
                    go('teeth', `أُنجز سحب عصب السن 46 وأُضيف 60 دولارًا إلى الحساب${with_}.`);
                  } else {
                    work.put(START);
                    go('canal', `بدأ سحب عصب السن 46${with_}.`);
                  }
                  return;
                }
                const words = kept.length > 0 ? `حُفظ مع العمل: ${kept.join('، و')}.` : '';
                if (op.words !== undefined) {
                  const { name, place, charge } = op;
                  addCut(
                    surgery({
                      teeth: [],
                      other: { name, place, ...(charge ? { price: charge } : {}) },
                    }),
                    words,
                  );
                  return;
                }
                const note = surgery({ teeth: teeth.map((t) => tooth(t.n)) });
                addCut(op.done ? doneToday(note) : note, words);
              }}
              onBack={() => {
                go('teeth');
              }}
            />
          ) : null}
          {view === 'canal' ? (
            <CanalPage
              tooth="46"
              place="الرحى الأولى السفلية اليمنى"
              steps={work}
              reads={scene.reads}
              money={money}
              notices={notices}
              first={first}
              risks={
                <SafetyLine care={c} acts={acts && !offline} onCare={care.put} onOpen={questions} />
              }
              tests={
                <Box title="الاختبارات والتشخيص">
                  {lines.length > 0 ? (
                    lines.map((l) => (
                      <p key={l} className="text-caption">
                        {l}
                      </p>
                    ))
                  ) : (
                    <p className="text-text-muted">لم تُجرَ اختبارات اليوم.</p>
                  )}
                  <div>
                    <Button
                      size="sm"
                      onClick={() => {
                        go('tests');
                      }}
                    >
                      افتح الاختبارات
                    </Button>
                  </div>
                </Box>
              }
              onMoney={setMoney}
              noted={noted['canal']}
              onNoted={(canal) => {
                setNoted({ ...noted, canal });
              }}
              marks={marks}
              onMarks={setMarks}
              onBack={() => {
                go('teeth');
              }}
            />
          ) : null}
          {view === 'surgery' && cutSteps ? (
            <SurgeryPage
              key={at}
              steps={cutSteps}
              charged={scene.charged ?? 'جراحي'}
              reads={scene.reads === 'signed' ? 'signed' : undefined}
              offline={offline}
              noted={noted[title(cutSteps.now)]}
              onNoted={(words) => {
                setNoted({ ...noted, [title(cutSteps.now)]: words });
              }}
              onMistake={(why) => {
                cuts.put(cuts.now.filter((_, i) => i !== at));
                go('teeth', `أُغلقت ملاحظة ${title(cutSteps.now)}. السبب: ${why}.`);
              }}
              onBack={() => {
                go('teeth');
              }}
            />
          ) : null}
        </TabPanel>
      </Tabs>
    </div>
  );
}
