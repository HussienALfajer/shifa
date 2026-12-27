// One session as it goes on: which task, its clock, and what is written down. No names, only a code.
import { check, type Hazard } from './check.ts';
import { type ChartName, type State, type Task, tasksFor } from './tasks.ts';

export type Result = 'right' | 'helped' | 'wrong' | 'gave-up' | 'timed-out';
export interface Entry {
  task: string;
  chart: ChartName;
  result: Result;
  seconds: number;
  undos: number;
  helps: number;
  /** How often the walk through the screen was opened, and "done" was pressed on an unsaved record. */
  tours: number;
  unsaved: number;
  hazards: readonly Hazard[];
  missing: readonly string[];
  extra: readonly string[];
}
export const QUESTIONS = [
  'ما أصعب شيء واجهته؟',
  'ما الكلمة أو الرمز الذي لم تفهمه، أو تسمّيه باسم آخر؟',
  'ما الشيء الذي تحتاجه كل يوم ولم تجده؟',
  'هل تفتح هذه الشاشة أمام المريض لتشرح له؟ لماذا؟',
  'لو غيّرنا شيئًا واحدًا، ماذا تغيّر؟',
] as const;
/** The card is read, the task is done, an answer given aloud is judged, the end. */
export type Phase = 'card' | 'doing' | 'judge' | 'end';
export interface Session {
  version: 1;
  code: string;
  device: string;
  date: string;
  phase: Phase;
  at: number;
  /** Milliseconds: when the clock was started last, 0 while the drawing is still being built. */
  since: number;
  /** Milliseconds that were spent before the page was reloaded, and when it was last seen open. */
  spent: number;
  seen: number;
  state: State;
  undos: number;
  helps: number;
  tours: number;
  unsaved: number;
  log: readonly Entry[];
  answers: readonly string[];
}

const FRESH = { since: 0, spent: 0, seen: 0, undos: 0, helps: 0, tours: 0, unsaved: 0 };
const task = (s: Session): Task | undefined => tasksFor(s.code)[s.at];
export const taskOf = task;

export function begin(code: string, device: string, now: number): Session {
  const [first] = tasksFor(code);
  if (!first) throw new Error('no tasks');
  return {
    version: 1,
    code,
    device,
    date: new Date(now).toISOString().slice(0, 10),
    phase: 'card',
    at: 0,
    ...FRESH,
    state: first.start,
    log: [],
    answers: QUESTIONS.map(() => ''),
  };
}
export const start = (s: Session): Session => ({ ...s, phase: 'doing' });
/** The clock starts when the chart can be pressed: a slow tablet is not the doctor's time. */
export const ready = (s: Session, now: number): Session =>
  s.phase === 'doing' && s.since === 0 ? { ...s, since: now, seen: now } : s;
export const spentAt = (s: Session, now: number) => s.spent + (s.since === 0 ? 0 : now - s.since);

/** What was said aloud: the sites that were left out, and whether a wrong one was named. */
export interface Aloud {
  missing: readonly string[];
  other: boolean;
}

/** How the running task ended; `aloud` is the judgement of an answer that was spoken. */
export function finish(
  s: Session,
  how: 'done' | 'gave-up' | 'timed-out',
  now: number,
  aloud?: Aloud,
): Session {
  const t = task(s);
  if (!t) return s;
  const seconds = Math.min(t.limit, Math.round(spentAt(s, now) / 1000));
  if (how === 'done' && t.answer && aloud === undefined) {
    // The clock stops while the answer is judged.
    return { ...s, phase: 'judge', spent: seconds * 1000, since: 0 };
  }
  const verdict = check(t, s.state);
  const right = aloud ? aloud.missing.length === 0 && !aloud.other : verdict.right && !t.answer;
  const result: Result = how !== 'done' ? how : !right ? 'wrong' : s.helps > 0 ? 'helped' : 'right';
  const entry: Entry = {
    task: t.id,
    chart: t.chart,
    result,
    seconds,
    undos: s.undos,
    helps: s.helps,
    tours: s.tours,
    unsaved: s.unsaved,
    hazards: how === 'gave-up' ? [] : verdict.hazards,
    missing: aloud?.missing ?? verdict.missing,
    extra: aloud?.other ? ['another site'] : verdict.extra,
  };
  const at = s.at + 1;
  const next = tasksFor(s.code)[at];
  return {
    ...s,
    at,
    phase: next ? 'card' : 'end',
    ...FRESH,
    state: next?.start ?? s.state,
    log: [...s.log, entry],
  };
}

/** What is sent: the code, the device and the log; never the doctor's name. */
export const report = (s: Session): string =>
  JSON.stringify(
    {
      spike: '0.3-S8',
      version: s.version,
      participant: s.code,
      device: s.device,
      date: s.date,
      tasks: s.log,
      answers: QUESTIONS.map((question, i) => ({ question, answer: s.answers[i] ?? '' })),
    },
    null,
    2,
  );

const KEY = 'shifa-s8-session';
/** A page that may not store goes on without it: only a reload would then lose the session. */
export function canKeep(): boolean {
  try {
    localStorage.setItem(`${KEY}-try`, '1');
    localStorage.removeItem(`${KEY}-try`);
    return true;
  } catch {
    return false;
  }
}
export function keep(s: Session | undefined) {
  if (!canKeep()) return;
  if (s) localStorage.setItem(KEY, JSON.stringify(s));
  else localStorage.removeItem(KEY);
}
export function kept(): Session | undefined {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Session | null;
    if (s?.version !== 1) return undefined;
    // While the page was closed nobody worked: only what was seen counts.
    return { ...s, spent: spentAt(s, Math.max(s.since, s.seen)), since: 0 };
  } catch {
    return undefined;
  }
}
