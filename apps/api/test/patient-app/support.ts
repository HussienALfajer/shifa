// Helpers of the A-11b-04 tests: the app of one account on one phone (its session opened straight in the
// tables; signing in has its own tests), its people, the charts the desk registers on its number, and
// the clinic's side of the links.
import { randomUUID } from 'node:crypto';
import {
  AccountPerson,
  AppLinks,
  ChartLink,
  type FoundChart,
  FoundChartList,
  PersonList,
} from '@shifa/contracts';
import { auditEvent, chartLink, patientAccount } from '@shifa/db';
import { and, asc, eq, like } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { Browser, ok, said, signedIn } from '../online-booking/support.ts';
import { type ChartBody, candidatesOf, edit, registered } from '../patients/support.ts';
import { db, type PageWorld, pageWorld } from '../public-page/support.ts';
import { get, post } from '../scheduling/support.ts';
import type { Clinic } from '../team/support.ts';

export { db, ok, said };

export interface Who {
  given: string;
  father: string | null;
  family: string;
}
export const LAILA: Who = { given: 'ليلى', father: 'سعيد', family: 'التجريبي' };

/** The desk corrects a chart; a chart like it is acknowledged. */
export async function corrected(
  w: PageWorld,
  chart: Pick<ChartBody, 'id' | 'updatedAt'>,
  fields: Record<string, unknown>,
): Promise<ChartBody> {
  const body = { expectedUpdatedAt: chart.updatedAt, ...fields };
  let res = await edit(w.world, w.desk.cookie, chart.id, body);
  const ids = res.statusCode === 409 ? candidatesOf(res).map((c) => c.card?.id ?? '') : [];
  if (ids.length > 0) {
    res = await edit(w.world, w.desk.cookie, chart.id, { ...body, acknowledgedCandidateIds: ids });
  }
  return ok(res) as ChartBody;
}

/** The account's number went to somebody new. */
export const retired = ({ accountId }: Pick<App, 'accountId'>, at = new Date()) =>
  db()
    .update(patientAccount)
    .set({ phoneE164: null, retiredAt: at })
    .where(eq(patientAccount.id, accountId));

/** One account's app. */
export class App {
  readonly accountId: string;
  readonly phone: string;
  readonly browser: Browser;

  constructor(of: { accountId: string; phone: string; browser: Browser }) {
    this.accountId = of.accountId;
    this.phone = of.phone;
    this.browser = of.browser;
  }

  raw(...call: Parameters<Browser['call']>): Promise<LightMyRequestResponse> {
    return this.browser.call(...call);
  }

  async call(...call: Parameters<Browser['call']>): Promise<unknown> {
    return ok(await this.raw(...call));
  }

  async persons(): Promise<AccountPerson[]> {
    return PersonList.parse(await this.call('GET', '/patient/persons')).items;
  }

  async person(id: string): Promise<AccountPerson> {
    const found = (await this.persons()).find((p) => p.id === id);
    if (!found) throw new Error('no such person');
    return found;
  }

  /** Says who the holder is, or corrects it. */
  async self(
    name = LAILA,
    { sex = 'female', birthDate = '1984-05-05' }: { sex?: string; birthDate?: string } = {},
  ): Promise<AccountPerson> {
    const before = (await this.persons()).find((p) => p.isHolder);
    return AccountPerson.parse(
      await this.call('PUT', '/patient/persons/self', {
        name,
        sex,
        birthDate,
        expectVersion: before?.version ?? 0,
      }),
    );
  }

  async add(
    relation: string,
    birthDate: string,
    { name = { ...LAILA, given: 'سامي' }, sex = 'male' }: { name?: Who; sex?: string } = {},
  ): Promise<AccountPerson> {
    const body = { commandId: randomUUID(), name, sex, birthDate, relation };
    return AccountPerson.parse(await this.call('POST', '/patient/persons', body));
  }

  async found(): Promise<FoundChart[]> {
    return FoundChartList.parse(await this.call('GET', '/patient/charts/found')).items;
  }

  linkRaw(found: Pick<FoundChart, 'id'>, personId: string, birthYear: number, id = randomUUID()) {
    const body = { commandId: id, personId, birthYear };
    return this.raw('POST', `/patient/charts/found/${found.id}/link`, body);
  }

  async link(found: Pick<FoundChart, 'id'>, personId: string, birthYear: number) {
    return ChartLink.parse(ok(await this.linkRaw(found, personId, birthYear)));
  }

  /** Links the only chart with this given name. */
  async linkNamed(given: string, personId: string, birthYear: number) {
    const chart = (await this.found()).find((c) => c.givenName === given);
    if (!chart) throw new Error('not found');
    return this.link(chart, personId, birthYear);
  }
}

export interface AppWorld extends PageWorld {
  /** The app on a new phone; `phone`: a second device of the account that has it. */
  phoneApp: (phone?: string) => Promise<App>;
  /** A chart the desk registers. */
  chart: (of: ChartOf) => Promise<ChartBody>;
}
export interface ChartOf {
  phone: string;
  who?: Who;
  birthDate?: string;
  sex?: string;
  /** Another clinic's than the world's. */
  clinic?: Clinic;
  extra?: Record<string, unknown>;
}

export async function appWorld(
  seed: number,
  options: Parameters<typeof pageWorld>[1] = {},
): Promise<AppWorld> {
  return withApps(await pageWorld(seed, options));
}

export function withApps<W extends PageWorld>(w: W): W & AppWorld {
  return {
    ...w,
    phoneApp: async (phone) => new App(await signedIn(w, new Browser(w.app, 'app'), phone)),
    chart: ({ phone, who = LAILA, birthDate = '1984-05-05', sex = 'female', clinic, extra }) =>
      registered(w.world, clinic ? clinic.owner.cookie : w.desk.cookie, {
        contactPhone: phone,
        givenName: who.given,
        fatherName: who.father,
        familyName: who.family,
        birthDate,
        sex,
        ...extra,
      }),
  };
}

/** Everything a patient answered of themselves, linked to a chart of theirs with the file open. */
export async function withOwnChart(w: AppWorld, of: Partial<ChartOf> = {}) {
  const app = await w.phoneApp(of.phone);
  const chart = await w.chart({ ...of, phone: app.phone });
  const { birthDate = '1984-05-05', sex = 'female', who = LAILA } = of;
  const me = await app.self(who, { sex, birthDate });
  const link = await app.linkNamed(who.given, me.id, Number(birthDate.slice(0, 4)));
  return { app, chart, me, link };
}

export const cardRaw = (w: PageWorld, id: string, cookie = w.desk.cookie) =>
  get(w.app, `/patients/${id}/app-links`, cookie);
/** «حساب المريض» as the desk reads it. */
export async function cardOf(w: PageWorld, id: string, cookie = w.desk.cookie) {
  const { card } = AppLinks.parse(ok(await cardRaw(w, id, cookie)));
  if (!card) throw new Error('no card');
  return card;
}
export const deskDo = (
  w: PageWorld,
  patientId: string,
  path: string,
  body: Record<string, unknown>,
  cookie = w.desk.cookie,
) =>
  post(
    w.app,
    `/patients/${patientId}/app-links${path}`,
    { commandId: randomUUID(), ...body },
    cookie,
  );

/** A chart's links as they are stored, the first made first. */
export const linkRows = (patientId: string) =>
  db()
    .select()
    .from(chartLink)
    .where(eq(chartLink.patientId, patientId))
    .orderBy(asc(chartLink.createdAt), asc(chartLink.id));

/** The audit of a chart or a paper whose event begins so, the oldest first. */
export const auditOf = (targetId: string, prefix: string) =>
  db()
    .select()
    .from(auditEvent)
    .where(and(eq(auditEvent.targetId, targetId), like(auditEvent.event, `${prefix}%`)))
    .orderBy(asc(auditEvent.at), asc(auditEvent.id));

export const attemptsLeft = (res: LightMyRequestResponse) =>
  res.json<{ error: { attemptsLeft?: number } }>().error.attemptsLeft;
