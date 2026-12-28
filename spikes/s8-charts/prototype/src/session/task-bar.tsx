// What is asked, above the chart while the doctor works; apart from it, the buttons of whoever runs
// the session.
import { useEffect, useState } from 'react';
import type { Task } from './tasks.ts';

/** Pressed once it asks, pressed again soon after it does. */
function useSure(): [boolean, () => void] {
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return undefined;
    const clock = setTimeout(() => {
      setSure(false);
    }, 5000);
    return () => {
      clearTimeout(clock);
    };
  }, [sure]);
  return [
    sure,
    () => {
      setSure(true);
    },
  ];
}

export function TaskBar({
  task,
  step,
  helps,
  untouched,
  unsaved,
  onUnsaved,
  onHelp,
  onDone,
  onGiveUp,
}: {
  task: Task;
  step: string;
  helps: number;
  /** Nothing on the chart has changed yet. */
  untouched: boolean;
  /** A record is open that would be lost. */
  unsaved: boolean;
  onUnsaved: () => void;
  onHelp: (by: 1 | -1) => void;
  onDone: () => void;
  onGiveUp: () => void;
}) {
  const [sureDone, askDone] = useSure();
  const [sureEnd, askEnd] = useSure();
  const [told, setTold] = useState(false);
  const word = told && unsaved ? 'عندك تسجيل لم يُحفظ. سجّله أو ألغه، ثم أنهِ المهمة.' : '';
  return (
    <>
      <section className="session-bar around" aria-label="المهمة">
        <div>
          <small>{step}</small>
          <p>{task.say}</p>
          <p className="session-warn" aria-live="assertive">
            {word}
          </p>
        </div>
        <button
          type="button"
          className="session-go"
          onClick={() => {
            if (unsaved) {
              setTold(true);
              onUnsaved();
            } else if (untouched && !sureDone) askDone();
            else onDone();
          }}
        >
          {sureDone && untouched ? 'لم يتغيّر شيء. اضغط ثانية' : 'أنهيت المهمة'}
        </button>
      </section>
      <details className="session-runner around">
        <summary>
          {`لمدير الجلسة${task.dictate ? ': الأرقام التي تُقرأ، والمساعدة' : ''}`}
          {helps > 0 ? ` (ساعدته: ${String(helps)})` : ''}
        </summary>
        {task.dictate?.map(({ side, teeth }) => (
          <div key={side} className="session-numbers">
            <b>{side}</b>
            {teeth.map(({ n, depths }) => (
              <span key={n}>
                <small>{n}</small>
                <bdi dir="ltr">{depths}</bdi>
              </span>
            ))}
          </div>
        ))}
        <div className="session-acts">
          <button
            type="button"
            className="session-quiet"
            onClick={() => {
              onHelp(1);
            }}
          >
            ساعدته
          </button>
          {helps > 0 ? (
            <button
              type="button"
              className="session-quiet"
              onClick={() => {
                onHelp(-1);
              }}
            >
              لم أساعده، ضُغط بالخطأ
            </button>
          ) : null}
          <button
            type="button"
            className="session-quiet"
            data-sure={sureEnd}
            onClick={() => {
              if (sureEnd) onGiveUp();
              else askEnd();
            }}
          >
            {sureEnd ? 'تُحسب غير مكتملة. اضغط ثانية' : 'إنهاء دون إكمال'}
          </button>
        </div>
      </details>
    </>
  );
}
