// Helpers of the A-11a-04 tests: a browser with its own network and cookies, a patient signed in on it
// (the account is opened straight in the tables; signing in has its own tests), a published clinic
// whose doctor takes bookings online, and the calls of the booking routes.
import { randomBytes, randomUUID } from 'node:crypto';
import {
  BookedAppointment,
  Hold,
  type MyAppointment,
  MyAppointmentDetail,
  MyAppointmentList,
  type NextFree,
  OnlineRequestList,
  PATIENT_APP_HEADER,
  PATIENT_OWN_WORK_HEADER,
} from '@shifa/contracts';
import { patientAccount } from '@shifa/db';
import { testAuthDb } from '@shifa/db/testing';
import type { LightMyRequestResponse } from 'fastify';
import { PatientSessions } from '../../src/modules/patient-account/index.ts';
import type { Method } from '../messaging/support.ts';
import {
  clinicPage,
  db,
  errorOf,
  online,
  type PageWorld,
  pageWorld,
  publishedClinic,
  type RuleFields,
} from '../public-page/support.ts';
import { at, DAMASCUS_DAY, DAY, type Member, NEXT_DAY } from '../queue/support.ts';
import type { TestApp } from '../support.ts';
import { freshIp } from '../verification/support.ts';

export { at, DAMASCUS_DAY, DAY, NEXT_DAY };

/** One browser, or the app on one phone: a secret of the device and a token, and no cookie. */
export class Browser {
  readonly ip = freshIp();
  readonly jar = new Map<string, string>();
  readonly device = randomBytes(32).toString('base64url');
  token: string | undefined;
  /** What the app does while nobody touches it, as when a push wakes it. */
  isByItself = false;
  /** Which app it says it is, `0.2.0`; undefined: it says nothing. */
  version: string | undefined;
  readonly #app: TestApp;
  readonly #client: 'app' | undefined;

  constructor(app: TestApp, client?: 'app') {
    this.#app = app;
    this.#client = client;
  }

  get cookie(): string {
    return [...this.jar].map(([name, value]) => `${name}=${value}`).join('; ');
  }

  keep(line: string): void {
    const [pair = ''] = line.split(';');
    const cut = pair.indexOf('=');
    const [name, value] = [pair.slice(0, cut), pair.slice(cut + 1)];
    if (value === '') this.jar.delete(name);
    else this.jar.set(name, value);
  }

  get client(): 'web' | 'app' {
    return this.#client ?? 'web';
  }

  #headers(): Record<string, string> {
    if (this.client === 'web') return this.jar.size === 0 ? {} : { cookie: this.cookie };
    return {
      'x-shifa-device': this.device,
      ...(this.token === undefined ? {} : { authorization: `Patient ${this.token}` }),
      ...(this.version === undefined ? {} : { [PATIENT_APP_HEADER]: `android/${this.version}` }),
      ...(this.isByItself ? { [PATIENT_OWN_WORK_HEADER]: '1' } : {}),
    };
  }

  async call(method: Method, url: string, body?: unknown): Promise<LightMyRequestResponse> {
    const res = await this.#app.app.inject({
      method,
      url,
      remoteAddress: this.ip,
      headers: this.#headers(),
      ...(body === undefined ? {} : { payload: body as Record<string, unknown> }),
    });
    for (const line of [res.headers['set-cookie'] ?? []].flat()) this.keep(line);
    return res;
  }
}

/** The answer of a call that must succeed. */
export function ok(res: LightMyRequestResponse): unknown {
  if (res.statusCode >= 300) throw new Error(`${String(res.statusCode)} ${res.body}`);
  return res.body === '' ? undefined : res.json();
}

export interface OnlineError {
  status: number;
  code: string | undefined;
  nearest?: NextFree[] | undefined;
  bookingLimit?: { kind: string; own: { appointmentId: string } | null } | undefined;
  clinicPhone?: string | null | undefined;
  requestHandled?: { outcome: string; byName: string | null; at: string } | undefined;
}

export function refused(res: LightMyRequestResponse): OnlineError {
  if (res.statusCode < 400) throw new Error(`not refused: ${String(res.statusCode)} ${res.body}`);
  const { code, nearest, bookingLimit, clinicPhone, requestHandled } = res.json<{
    error: Omit<OnlineError, 'status'>;
  }>().error;
  return { status: res.statusCode, code, nearest, bookingLimit, clinicPhone, requestHandled };
}
export const said = (res: LightMyRequestResponse) => [res.statusCode, errorOf(res).code];

export interface OnlineWorld extends PageWorld {
  address: string;
  /** Who is booked online. */
  dentist: Member;
  slug: string;
  browser: (client?: 'app') => Browser;
  /** A patient signed in on a browser of theirs. */
  patient: (client?: 'app') => Promise<Patient>;
}
export interface Patient {
  browser: Browser;
  accountId: string;
  phone: string;
}

/** Today of the doctor: times of ten minutes 09:00 to 13:00, numbers from 17:00; it is 06:xx. */
export async function onlineWorld(
  seed: number,
  rule: Partial<RuleFields> = {},
  options: Parameters<typeof pageWorld>[1] = {},
): Promise<OnlineWorld> {
  const w = await pageWorld(seed, options);
  const address = `online-${String(seed)}`;
  const dentist = await publishedClinic(w, address);
  await online(w, dentist, { noticeHours: 0, deadlineHours: 2, approval: false, ...rule });
  const slug = (await clinicPage(w, address)).doctors?.[0]?.slug ?? '';
  const browser = (client?: 'app') => new Browser(w.app, client);
  return {
    ...w,
    address,
    dentist,
    slug,
    browser,
    patient: async (client) => signedIn(w, browser(client)),
  };
}

export async function signedIn(
  w: Pick<PageWorld, 'world' | 'app'>,
  browser: Browser,
  phone = w.world.phone(),
  /** The clinic whose reception confirmed the phone; null: the phone itself did. */
  provenIn: string | null = null,
): Promise<Patient> {
  const [row] = await db()
    .insert(patientAccount)
    .values({ phoneE164: phone })
    .onConflictDoUpdate({ target: patientAccount.phoneE164, set: { phoneE164: phone } })
    .returning({ id: patientAccount.id });
  if (!row) throw new Error('no account');
  const sessions = w.app.app.get(PatientSessions);
  const { client } = browser;
  const opened = await testAuthDb().withAuth((tx) =>
    sessions.open(tx, row.id, { client, provenIn }),
  );
  if (opened.cookie !== null) browser.keep(opened.cookie);
  browser.token = opened.token ?? undefined;
  return { browser, accountId: row.id, phone };
}

type Shop = Pick<OnlineWorld, 'address' | 'slug' | 'typeId'>;
export type When = { startsAt: string } | { queue: { date: string; shiftId: string } };
/** `time` of DAY, or of `date`. */
export const slot = (time: string, date = DAY): When => ({ startsAt: at(date, time) });
export const evening = (date = DAY): When => ({ queue: { date, shiftId: '17:00' } });

export const holdOf = (w: Shop, browser: Browser, when: When) =>
  browser.call('POST', '/public/holds', {
    address: w.address,
    doctorSlug: w.slug,
    typeId: w.typeId,
    ...when,
  });
export const held = async (w: Shop, browser: Browser, when: When) =>
  Hold.parse(ok(await holdOf(w, browser, when)));
export const readHold = async (browser: Browser, id: string) =>
  Hold.parse(ok(await browser.call('GET', `/public/holds/${id}`)));

const GIVEN = ['ليلى', 'هالة', 'رنا', 'سلمى', 'نور', 'ريم', 'دانا', 'لمى', 'مها', 'سمر', 'رشا'];
/** Someone new, typed: `n` makes another person. */
export const somebody = (n = 0, extra: Record<string, unknown> = {}) => ({
  name: { given: GIVEN[n % GIVEN.length], father: 'سعيد', family: 'التجريبي' },
  sex: 'female',
  birthDate: `19${String(80 + (n % 20))}-03-0${String(1 + (n % 9))}`,
  relation: n === 0 ? 'self' : 'other',
  ...extra,
});

export type Whom = { person: Record<string, unknown> } | { personId: string };
/** The person of an earlier booking. */
export const sameAs = ({ person }: Pick<MyAppointment, 'person'>) => ({
  personId: person.id ?? '',
});
export const confirmBody = (
  holdId: string,
  whom: Whom = { person: somebody() },
  extra: Record<string, unknown> = {},
) => ({ id: randomUUID(), holdId, booker: null, privacyVersion: 1, ...whom, ...extra });

export const confirmOf = (p: Patient, body: Record<string, unknown>) =>
  p.browser.call('POST', '/patient/bookings', body);

/** Holds `when` and tries to book it. */
export async function tryBook(
  w: Shop,
  p: Patient,
  when: When,
  whom?: Whom,
  extra?: Record<string, unknown>,
): Promise<LightMyRequestResponse> {
  const hold = await held(w, p.browser, when);
  return confirmOf(p, confirmBody(hold.id, whom, extra));
}

export const booked = async (...of: Parameters<typeof tryBook>) =>
  BookedAppointment.parse(ok(await tryBook(...of)));
/** For someone else than the holder. */
export const bookedFor = (w: Shop, p: Patient, when: When, n: number) =>
  booked(w, p, when, { person: somebody(n) }, { booker: 'سعاد التجريبي' });

export const mineOf = async (p: Patient, id: string) =>
  MyAppointmentDetail.parse(ok(await p.browser.call('GET', `/patient/appointments/${id}`)));
export const listOf = async (p: Patient, query = '') =>
  MyAppointmentList.parse(ok(await p.browser.call('GET', `/patient/appointments${query}`)));

type Seen = Pick<MyAppointment, 'id' | 'updatedAt'>;
export const cancelOf = (p: Patient, seen: Seen, commandId = randomUUID()) =>
  p.browser.call('POST', `/patient/appointments/${seen.id}/cancel`, {
    commandId,
    expectedUpdatedAt: seen.updatedAt,
  });
export const moveOf = (p: Patient, seen: Seen, startsAt: string, id = randomUUID()) =>
  p.browser.call('POST', `/patient/appointments/${seen.id}/move`, {
    id,
    startsAt,
    expectedUpdatedAt: seen.updatedAt,
  });

/** What waits in the branch, as `cookie` reads it. */
export async function requestsOf(w: OnlineWorld, cookie = w.desk.cookie) {
  const url = `/booking/requests?branchId=${w.clinic.branchId}`;
  const res = await w.app.app.inject({ method: 'GET', url, headers: { cookie } });
  return OnlineRequestList.parse(ok(res)).items;
}

export function answerOf(
  w: OnlineWorld,
  request: { appointmentId: string; updatedAt: string },
  how: 'accept' | { decline: string },
  {
    cookie = w.desk.cookie,
    commandId = randomUUID(),
  }: { cookie?: string; commandId?: string } = {},
): Promise<LightMyRequestResponse> {
  const accept = how === 'accept';
  return w.app.app.inject({
    method: 'POST',
    url: `/booking/requests/${request.appointmentId}/${accept ? 'accept' : 'decline'}`,
    headers: { cookie },
    payload: {
      commandId,
      expectedUpdatedAt: request.updatedAt,
      ...(accept ? {} : { reason: how.decline }),
    },
  });
}
