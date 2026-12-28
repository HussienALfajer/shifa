// One session with a doctor: the code, one task after the other on its own prepared chart, the end.

import { useEffect, useState } from 'react';
import { ChartDefs } from '../dental/tooth-view.tsx';
import { MouthScreen } from '../mouth/mouth-screen.tsx';
import type { Before } from '../perio/use-entry.ts';
import { SkeletonScreen } from '../skeleton/skeleton-screen.tsx';
import { EndCard } from './end-card.tsx';
import { JudgeCard } from './judge-card.tsx';
import { begin, canKeep, finish, keep, kept, ready, type Session, start, taskOf } from './log.ts';
import { TaskBar } from './task-bar.tsx';
import { DENTISTS, type State, SURGEONS, type Task, tasksFor } from './tasks.ts';

const deviceNow = () =>
  `${String(window.innerWidth)}x${String(window.innerHeight)}${navigator.maxTouchPoints > 0 ? ' touch' : ''}`;

export function SessionPage({ onLeave }: { onLeave: () => void }) {
  const [session, setSession] = useState<Session | undefined>(kept);
  const [stored] = useState(canKeep);
  const [unsaved, setUnsaved] = useState(false);
  const change = (next: (s: Session) => Session) => {
    setSession((s) => s && next(s));
  };
  const task = session && taskOf(session);
  const doing = session?.phase === 'doing';
  const { since = 0, spent = 0 } = session ?? {};
  useEffect(() => {
    keep(session);
  }, [session]);

  // The clock waits for the drawing, and goes on writing down that somebody is here.
  useEffect(() => {
    if (!doing) return undefined;
    const tick = setInterval(
      () => {
        setSession((s) => {
          if (!s) return s;
          if (s.since > 0) return { ...s, seen: Date.now() };
          return document.querySelector('[data-ready]') ? ready(s, Date.now()) : s;
        });
      },
      since === 0 ? 100 : 5000,
    );
    return () => {
      clearInterval(tick);
    };
  }, [doing, since]);

  // The time runs out on its own: the task then counts as not done.
  const deadline = doing && task && since > 0 ? since + task.limit * 1000 - spent : undefined;
  useEffect(() => {
    if (deadline === undefined) return undefined;
    const clock = setTimeout(
      () => {
        setSession((s) => s && finish(s, 'timed-out', Date.now()));
      },
      Math.max(0, deadline - Date.now()),
    );
    return () => {
      clearTimeout(clock);
    };
  }, [deadline]);

  if (!session) {
    return (
      <Page>
        <StartCard
          onBegin={(code) => {
            setSession(begin(code, deviceNow(), Date.now()));
          }}
          onLeave={onLeave}
        />
      </Page>
    );
  }
  if (session.phase === 'end' || !task) {
    return (
      <Page>
        <EndCard
          session={session}
          onAnswer={(i, text) => {
            change((s) => ({ ...s, answers: s.answers.map((a, k) => (k === i ? text : a)) }));
          }}
          onNew={() => {
            setSession(undefined);
          }}
        />
      </Page>
    );
  }
  const total = tasksFor(session.code).length;
  if (session.phase === 'card') {
    const last = session.log.at(-1);
    return (
      <Page>
        <section className="session-card" aria-live="polite">
          {last?.result === 'timed-out' ? (
            <p className="session-note">انتهى وقت المهمة السابقة. لا بأس، ننتقل إلى التالية.</p>
          ) : null}
          <small>{`المهمة ${String(session.at + 1)} من ${String(total)}`}</small>
          <h1>{task.say}</h1>
          <button
            type="button"
            className="session-go"
            onClick={() => {
              setUnsaved(false);
              change(start);
            }}
          >
            ابدأ
          </button>
          {stored ? null : (
            <p className="session-note">
              هذا المتصفح لا يحفظ الجلسة، فلا تُغلق الصفحة ولا تُعد تحميلها قبل نهايتها.
            </p>
          )}
        </section>
      </Page>
    );
  }
  if (session.phase === 'judge') {
    return (
      <Page>
        <JudgeCard
          answer={task.answer ?? []}
          onJudge={(aloud) => {
            change((s) => finish(s, 'done', Date.now(), aloud));
          }}
        />
      </Page>
    );
  }
  return (
    <Page>
      <TaskBar
        key={task.id}
        task={task}
        step={`المهمة ${String(session.at + 1)} من ${String(total)}`}
        helps={session.helps}
        untouched={!task.answer && JSON.stringify(session.state) === JSON.stringify(task.start)}
        unsaved={unsaved}
        onUnsaved={() => {
          change((s) => ({ ...s, unsaved: s.unsaved + 1 }));
        }}
        onHelp={(by) => {
          change((s) => ({ ...s, helps: s.helps + by }));
        }}
        onDone={() => {
          change((s) => finish(s, 'done', Date.now()));
        }}
        onGiveUp={() => {
          change((s) => finish(s, 'gave-up', Date.now()));
        }}
      />
      <TaskChart
        key={`chart-${task.id}`}
        task={task}
        state={session.state}
        onState={(part) => {
          change((s) => ({ ...s, state: { ...s.state, ...part } }));
        }}
        onUndo={() => {
          change((s) => ({ ...s, undos: s.undos + 1 }));
        }}
        onTour={() => {
          change((s) => ({ ...s, tours: s.tours + 1 }));
        }}
        onUnsaved={setUnsaved}
      />
    </Page>
  );
}

const Page = ({ children }: { children: React.ReactNode }) => (
  <main className="session">
    <ChartDefs />
    {children}
  </main>
);

function StartCard({ onBegin, onLeave }: { onBegin: (code: string) => void; onLeave: () => void }) {
  const groups = [
    ['طبيب أسنان: 10 مهام', DENTISTS],
    ['جرّاح عظام: 6 مهام', SURGEONS],
  ] as const;
  return (
    <section className="session-card">
      <h1>جلسة مع طبيب</h1>
      <p>اختر رمز المشارك. لا تكتب اسمه في أي مكان من هذه الصفحة.</p>
      {groups.map(([name, codes]) => (
        <fieldset key={name}>
          <legend>{name}</legend>
          {codes.map((code) => (
            <button
              key={code}
              type="button"
              className="session-code"
              onClick={() => {
                onBegin(code);
              }}
            >
              {code}
            </button>
          ))}
        </fieldset>
      ))}
      <button type="button" className="session-quiet" onClick={onLeave}>
        رجوع إلى الشاشات
      </button>
    </section>
  );
}

/** The real screen, on the state the task prepared. */
function TaskChart({
  task,
  state,
  onState,
  onUndo,
  onTour,
  onUnsaved,
}: {
  task: Task;
  state: State;
  onState: (part: Partial<State>) => void;
  onUndo: () => void;
  onTour: () => void;
  onUnsaved: (is: boolean) => void;
}) {
  const [charts, setCharts] = useState<readonly State['chart'][]>([]);
  const [bones, setBones] = useState<readonly State['findings'][]>([]);
  const [examPast, setExamPast] = useState<readonly Before[]>([]);
  if (task.chart === 'bones') {
    return (
      <SkeletonScreen
        findings={state.findings}
        canUndo={bones.length > 0}
        onChange={(findings) => {
          setBones([...bones, state.findings]);
          onState({ findings });
        }}
        onUndo={() => {
          const findings = bones.at(-1);
          setBones(bones.slice(0, -1));
          if (findings) onState({ findings });
          onUndo();
        }}
        onTour={onTour}
        onUnsaved={onUnsaved}
      />
    );
  }
  return (
    <MouthScreen
      opens={task.chart === 'dental' ? 'teeth' : 'gums'}
      chart={state.chart}
      canUndo={charts.length > 0}
      onChart={(chart) => {
        setCharts([...charts, state.chart]);
        onState({ chart });
      }}
      onUndo={() => {
        const chart = charts.at(-1);
        setCharts(charts.slice(0, -1));
        if (chart) onState({ chart });
        onUndo();
      }}
      exam={state.exam}
      before={state.before}
      beforeDate={Object.keys(state.before).length > 0 ? '12/06/2026' : undefined}
      skipped={state.skipped}
      examPast={examPast}
      onExamPast={(next) => {
        // An undo in the gum exam only shows in its shorter past.
        if (next.length < examPast.length) onUndo();
        setExamPast(next);
      }}
      onExam={(exam) => {
        onState({ exam });
      }}
      onSkip={(n) => {
        const { skipped } = state;
        onState({
          skipped: skipped.includes(n) ? skipped.filter((s) => s !== n) : [...skipped, n],
        });
      }}
      onTour={onTour}
      onUnsaved={onUnsaved}
    />
  );
}
