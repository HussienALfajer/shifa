// Helpers of the A-11a-02 tests: the queue tests' day (06:xx in the branch, every doctor at work
// 09:00–13:00 by time and 17:00–21:00 by number), a doctor verified straight in the tables (the
// papers have their own tests), the calls that publish a page, and a stranger's reads.
import { randomUUID } from 'node:crypto';
import {
  type DoctorPublicProfile,
  OnlineRule,
  OnlineRuleList,
  PublicClinic,
  PublicPage,
  type SaveOnlineRuleRequest,
} from '@shifa/contracts';
import { doctorProfile, doctorVerification } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import type { LightMyRequestResponse } from 'fastify';
import { put } from '../entitlements/support.ts';
import { type DayWorld, dayWorld, type Member } from '../queue/support.ts';
import { errorOf, get, patch, post } from '../scheduling/support.ts';
import type { TestApp } from '../support.ts';
import type { Clinic } from '../team/support.ts';

export { errorOf, get, patch, post, put };

export const db = () => superuserDb(workerDatabaseName());

/** What every write of the slice carries. */
export const command = (expectVersion: number) => ({ commandId: randomUUID(), expectVersion });

export interface PageWorld extends DayWorld {
  app: TestApp;
  admin: string;
}

export async function pageWorld(
  seed: number,
  options: Parameters<typeof dayWorld>[1] = {},
): Promise<PageWorld> {
  const day = await dayWorld(seed, options);
  const admin = day.world.admin.cookie;
  day.cookies.add(admin);
  return { ...day, app: day.world.app, admin };
}

/** The status and the error's code of a refusal. */
export const refusal = (res: LightMyRequestResponse) => [res.statusCode, errorOf(res).code];
export const reasonOf = (res: LightMyRequestResponse) => {
  const [first] = errorOf(res).details ?? [];
  return [res.statusCode, first?.path, first?.reason];
};

function ok(res: LightMyRequestResponse): unknown {
  if (res.statusCode !== 200) throw new Error(`${String(res.statusCode)} ${res.body}`);
  return res.json();
}

export interface Approved {
  name?: string;
  specialty?: 'general' | 'dental' | 'orthopedics';
  standing?: 'none' | 'verified' | 'stopped';
}

/** The platform's word on a doctor, written as an approval (or a stop) leaves it. */
export async function markVerified(
  w: Pick<PageWorld, 'clinic' | 'clock'>,
  { userId }: Pick<Member, 'userId'>,
  { name = 'سامر الحلبي', specialty = 'dental', standing = 'verified' }: Approved = {},
): Promise<void> {
  const now = w.clock.now();
  await db()
    .insert(doctorVerification)
    .values({
      userId,
      sentName: name,
      nameKey: name,
      sentSpecialty: specialty,
      sentLicence: 'LIC-7',
      licenceKey: 'lic7',
      sentAt: now,
      sentClinicId: w.clinic.clinicId,
      approvedLicence: 'LIC-7',
    })
    .onConflictDoNothing();
  const set = {
    standing,
    request: null,
    approvedName: name,
    approvedSpecialty: specialty,
    verifiedAt: now,
  };
  await db()
    .insert(doctorProfile)
    .values({ userId, ...set })
    .onConflictDoUpdate({ target: doctorProfile.userId, set });
}

export async function profileOf(app: TestApp, cookie: string): Promise<DoctorPublicProfile> {
  return ok(await get(app, '/me/public-profile', cookie)) as DoctorPublicProfile;
}

/** «أظهرني للمرضى», or not. */
export async function agree(
  w: Pick<PageWorld, 'app'>,
  { cookie }: Pick<Member, 'cookie'>,
  { clinicId }: Pick<Clinic, 'clinicId'>,
  agreed = true,
): Promise<void> {
  const { version } = await profileOf(w.app, cookie);
  ok(
    await put(
      w.app,
      `/me/public-profile/clinics/${clinicId}`,
      { ...command(version), agreed },
      cookie,
    ),
  );
}

export const PLACE = { address: 'شارع النيل، بناء 4', publicPhone: '+963944000111' };

export async function placed(
  w: Pick<PageWorld, 'app'>,
  clinic: Clinic,
  body: Record<string, unknown> = PLACE,
): Promise<void> {
  ok(await patch(w.app, `/branches/${clinic.branchId}`, body, clinic.owner.cookie));
}

export async function pageOf(w: Pick<PageWorld, 'app'>, cookie: string): Promise<PublicPage> {
  return PublicPage.parse(ok(await get(w.app, '/public-page', cookie)));
}

export const publishOf = async (w: Pick<PageWorld, 'app'>, cookie: string, address?: string) => {
  const { version } = await pageOf(w, cookie);
  const body = { ...command(version), ...(address === undefined ? {} : { address }) };
  return post(w.app, '/public-page/publish', body, cookie);
};
export const stopOf = async (w: Pick<PageWorld, 'app'>, cookie: string) =>
  post(w.app, '/public-page/stop', command((await pageOf(w, cookie)).version), cookie);

/** A doctor at work, verified and shown, in a clinic whose page is published at `address`. */
export async function publishedClinic(
  w: PageWorld,
  address: string,
  approved: Approved = {},
): Promise<Member> {
  const doctor = await w.doctor();
  await placed(w, w.clinic);
  await markVerified(w, doctor, approved);
  await agree(w, doctor, w.clinic);
  ok(await publishOf(w, w.owner, address));
  return doctor;
}

export async function rulesOf(w: PageWorld, cookie = w.owner): Promise<OnlineRule[]> {
  const res = await get(w.app, `/booking/online-rules?branchId=${w.clinic.branchId}`, cookie);
  return OnlineRuleList.parse(ok(res)).items;
}

export async function ruleFor(w: PageWorld, doctor: Member): Promise<OnlineRule> {
  const rule = (await rulesOf(w)).find((r) => r.doctor.memberId === doctor.membershipId);
  if (!rule) throw new Error('no rule');
  return rule;
}

export type RuleFields = Omit<SaveOnlineRuleRequest, 'commandId' | 'expectVersion'>;

/** A save's body: the rule as it stands, on, with what is `changed`. */
export function ruleBody(rule: OnlineRule, changed: Partial<RuleFields> = {}): RuleFields {
  const { typeIds, daysAhead, noticeHours, maxPerShift, deadlineHours, approval } = rule;
  return {
    on: true,
    typeIds: typeIds.length > 0 ? typeIds : rule.types.map((t) => t.id),
    ...{ daysAhead, noticeHours, maxPerShift, deadlineHours, approval },
    ...changed,
  };
}

/** Turns online booking on for the doctor, with what is `changed`. */
export async function online(
  w: PageWorld,
  doctor: Member,
  changed: Partial<RuleFields> = {},
): Promise<OnlineRule> {
  const rule = await ruleFor(w, doctor);
  const body = { ...command(rule.version), ...ruleBody(rule, changed) };
  const res = await put(w.app, `/booking/online-rules/${rule.scheduleId}`, body, w.owner);
  return OnlineRule.parse(ok(res));
}

/** A stranger's read under `/public`: no cookie. */
export const open = (w: Pick<PageWorld, 'app'>, path: string) => get(w.app, `/public${path}`);

export async function clinicPage(
  w: Pick<PageWorld, 'app'>,
  address: string,
): Promise<PublicClinic> {
  return PublicClinic.parse(ok(await open(w, `/clinics/${address}`)));
}

/** Slugs of the doctors a stranger finds on the page. */
export const shown = async (w: Pick<PageWorld, 'app'>, address: string) =>
  ((await clinicPage(w, address)).doctors ?? []).map((d) => d.slug);
