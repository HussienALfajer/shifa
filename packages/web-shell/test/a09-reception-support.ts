// Fixtures of reception's messages (slice A-09-06; drawings `A09Tasks`, `A09FollowUps`, `A09Bell`,
// `A09Delay`, `A09Replies`, `A09Messages`, `A09VerifyPhone`): waiting messages, follow-ups nobody
// booked, replies, notices, who hears of a delay, a message history and a phone's code. Typed from the
// generated client and parsed with the contracts by a09-contract.test.ts. Synthetic only.
import type { Schemas } from '@shifa/api-client-ts';
import { vi } from 'vitest';
import { type Person, person, phone } from './a03-support.ts';
import { BRANCH } from './a04-support.ts';
import type { A05dRole } from './a05d-support.ts';
import { a09Api, ago, ahead, ID, MASKED } from './a09-support.ts';
import { type FakeApi, json } from './support.ts';

export type Task = Schemas['Task'];
export type TaskList = Schemas['TaskList'];
export type FollowUp = Schemas['UnbookedFollowUp'];
export type FollowUpList = Schemas['FollowUpList'];
export type Reply = Schemas['Reply'];
export type Notice = Schemas['Notice'];
export type Audience = Schemas['DelayAudience'];
export type Told = Schemas['DelayTold'];
export type History = Schemas['MessageHistory'];
export type Head = Schemas['MessageHead'];
export type Claim = Schemas['PhoneClaim'];

export const SENDS = ['messages.view', 'messages.send'];

export const WHO: Person = person('female');
export const OTHER: Person = person('male');
export const COLLEAGUE = person('female').display;
export const DOCTOR_NAME = `د. ${person('male').display}`;
export const WHO_PHONE = phone();
export const OTHER_PHONE = phone();
/** The words of a waiting message as the server writes them. */
export const TEXT = 'نذكّرك بموعدك غدًا. للتأكيد أرسل: تأكيد';

/** What the server lets a member do with an open row nobody has. */
const FREE: Task['allowed'] = ['open', 'done', 'dismiss'];

export function task(n = 30, extra: Partial<Task> = {}): Task {
  return {
    id: ID(n),
    event: 'reminder',
    reason: 'no_opt_in',
    patient: { id: ID(n + 30), name: WHO.display },
    phone: WHO_PHONE,
    appointment: { id: ID(n + 15), startsAt: ahead(26 * 60), doctorName: DOCTOR_NAME },
    dueDate: null,
    text: TEXT,
    callOnly: false,
    taken: null,
    closesAt: ahead(26 * 60),
    version: 1,
    allowed: FREE,
    ...extra,
  };
}

export const mine = (from: Task): Task => ({
  ...from,
  taken: { memberId: ID(90), name: 'أنا', at: ago(1) },
  version: from.version + 1,
});

export const theirs = (from: Task): Task => ({
  ...from,
  taken: { memberId: ID(91), name: COLLEAGUE, at: ago(4) },
  version: from.version + 1,
  allowed: ['take_over'],
});

const isCall = (t: Task) => t.callOnly;

export function taskList(items: Task[], extra: Partial<TaskList> = {}): TaskList {
  const listed = items.filter((t) => t.reason !== 'no_reply');
  return {
    items,
    counts: {
      all: listed.length,
      whatsapp: listed.filter((t) => !isCall(t)).length,
      call: listed.filter(isCall).length,
      no_reply: items.length - listed.length,
    },
    whatsapp: 'linked',
    nextCursor: null,
    ...extra,
  };
}

export const TASKS = '/api/messaging/tasks';

export interface Desk {
  api: FakeApi;
  /** The rows the server has now; its commands change them. */
  rows: Task[];
  list: Partial<TaskList>;
}

/** Reception on «رسائل بانتظار الإرسال», over a server that keeps what was done. */
export function tasksDesk(
  rows: Task[],
  role: A05dRole = 'reception',
  permissions: string[] = SENDS,
): Desk {
  const desk: Desk = { api: receptionApi(role, permissions), rows, list: {} };
  const { answers } = desk.api;
  answers[TASKS] = () => json(200, taskList(desk.rows, desk.list));
  answers[`${TASKS}/count`] = () => json(200, { count: taskList(desk.rows).counts.all });
  for (const { id } of rows) {
    const now = () => {
      const found = desk.rows.find((t) => t.id === id);
      if (!found) throw new Error('closed');
      return found;
    };
    const put = (next: Task) => {
      desk.rows = desk.rows.map((t) => (t.id === id ? next : t));
      return json(200, next);
    };
    const gone = (closed: Task) => () => {
      desk.rows = desk.rows.filter((t) => t.id !== id);
      return json(200, closed);
    };
    const first = now();
    answers[`${TASKS}/${id}/taken`] = (body) =>
      body === undefined ? put({ ...now(), taken: null }) : put(mine({ ...now(), allowed: FREE }));
    const closed: Task = { ...first, allowed: ['reopen'] };
    answers[`${TASKS}/${id}/done`] = gone(closed);
    answers[`${TASKS}/${id}/dismiss`] = gone(closed);
    answers[`${TASKS}/${id}/reopen`] = () => {
      desk.rows = [first, ...desk.rows];
      return json(200, first);
    };
  }
  return desk;
}

/** A member who sends messages; no waiting row, reply, follow-up or notice until a test says so. */
export function receptionApi(role: A05dRole = 'reception', permissions: string[] = SENDS): FakeApi {
  const api = a09Api(role, permissions);
  api.answers[TASKS] = () => json(200, taskList([]));
  api.answers[`${TASKS}/count`] = () => json(200, { count: 0 });
  api.answers['/api/messaging/follow-ups'] = () => json(200, followUps([]));
  api.answers['/api/messaging/replies'] = () => json(200, { items: [] });
  api.answers['/api/me/notices'] = () => json(200, { items: [], nextCursor: null });
  api.answers['/api/me/notices/count'] = () => json(200, { unread: 0 });
  return api;
}

export const day = (days: number) =>
  new Date(Date.now() + 3 * 3_600_000 + days * 86_400_000).toISOString().slice(0, 10);

export function followUp(n = 40, extra: Partial<FollowUp> = {}): FollowUp {
  return {
    visitId: ID(n),
    patient: { id: ID(n + 30), name: WHO.display },
    fileNumber: 1042,
    phone: WHO_PHONE,
    doctorId: ID(99),
    doctorName: DOCTOR_NAME,
    date: day(2),
    overdueDays: -2,
    optIn: 'on',
    lastReminder: null,
    remindable: true,
    ...extra,
  };
}

export const followUps = (items: FollowUp[], extra: Partial<FollowUpList> = {}): FollowUpList => ({
  items,
  total: items.length,
  eventOn: true,
  nextCursor: null,
  ...extra,
});

export function reply(n = 50, extra: Partial<Reply> = {}): Reply {
  return {
    id: ID(n),
    kind: 'cancel_request',
    appointment: {
      id: ID(n + 10),
      startsAt: ahead(20 * 60),
      doctorName: DOCTOR_NAME,
      state: 'booked',
      updatedAt: ago(100),
    },
    patient: { id: ID(n + 20), name: WHO.display },
    at: ago(6),
    handled: null,
    ...extra,
  };
}

export function notice(n = 80, extra: Partial<Notice> = {}): Notice {
  return {
    id: ID(n),
    kind: 'cancel_request',
    at: ago(6),
    count: 1,
    branchId: BRANCH,
    subject: {
      appointmentId: ID(n + 5),
      patientName: WHO.display,
      doctorName: DOCTOR_NAME,
      startsAt: ahead(20 * 60),
    },
    readAt: null,
    handledBy: null,
    ...extra,
  };
}

export function audience(extra: Partial<Audience> = {}): Audience {
  return {
    total: 3,
    automatic: 1,
    manual: 1,
    call: 1,
    people: [
      { appointmentId: ID(61), name: WHO.display, startsAt: ahead(120), way: 'automatic' },
      { appointmentId: ID(62), name: OTHER.display, startsAt: ahead(140), way: 'manual' },
      { appointmentId: ID(63), name: COLLEAGUE, startsAt: ahead(20), way: 'call' },
    ],
    text: 'يتأخر الطبيب نحو 20 دقيقة.',
    eventOn: true,
    whatsapp: 'linked',
    alreadyTold: 0,
    ...extra,
  };
}

export const told = (extra: Partial<Told> = {}): Told => ({
  automatic: 1,
  manual: 1,
  call: 1,
  callList: [{ appointmentId: ID(63), name: COLLEAGUE, phone: OTHER_PHONE, startsAt: ahead(20) }],
  ...extra,
});

export function head(n = 70, extra: Partial<Head> = {}): Head {
  return {
    id: ID(n),
    event: 'reminder',
    appointmentId: ID(75),
    subjectAt: ahead(24 * 60),
    dueDate: null,
    channel: 'whatsapp',
    state: 'delivered',
    at: ago(30),
    dueAt: null,
    reason: null,
    byName: null,
    ...extra,
  };
}

export const history = (
  items: Head[] = [head()],
  optIn: Partial<History['optIn']> = {},
): History => ({
  optIn: {
    state: 'on',
    since: '2026-12-20T08:00:00.000Z',
    charts: 1,
    phoneVerifiedAt: null,
    ...optIn,
  },
  items,
  nextCursor: null,
});

/** Stands for the code of the patient's app; nothing real. */
export const APP_CODE = 'Q7M4PX';
export const claim = (extra: Partial<Claim> = {}): Claim => ({
  claimId: ID(95),
  kind: 'phone',
  phone: WHO_PHONE,
  expiresAt: ahead(8),
  charts: [
    {
      patientId: ID(96),
      name: WHO.display,
      fileNumber: 1042,
      sex: 'female',
      birthDate: '1992-05-14',
      birthDateEstimated: false,
    },
  ],
  ...extra,
});

/** What the page opened apart from itself, instead of a window. */
export function opened(): string[] {
  const urls: string[] = [];
  vi.stubGlobal('open', (url: string) => {
    urls.push(url);
    return null;
  });
  return urls;
}

export { MASKED };
