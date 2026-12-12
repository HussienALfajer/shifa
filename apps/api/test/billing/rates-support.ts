// The world of the A-06-03 rate tests: a two-branch clinic with a member per role (one desk in the
// second branch) and a second clinic. The clock stays at the database's time (setup links are
// checked against it) and every branch takes a whole-hour zone where it is between 10:00 and
// 10:59, so the tests' times (two hours on, an hour back, nine and twenty hours back) fall in the
// branch day they mean whenever the suite runs.
import type { RateNow, RatesNow } from '@shifa/contracts';
import { FixedClock } from '@shifa/testing';
import type { LightMyRequestResponse } from 'fastify';
import { patch } from '../scheduling/support.ts';
import {
  activeMember,
  addBranch,
  type Clinic,
  type TeamWorld,
  teamWorld,
} from '../team/support.ts';

export const HOUR = 3_600_000;
const DAY = 24 * HOUR;

interface Member {
  cookie: string;
  userId: string;
}

export interface RatesWorld {
  world: TeamWorld;
  clinic: Clinic;
  second: string;
  desk: Member;
  doctor: Member;
  assistant: Member;
  accountant: Member;
  deskOfSecond: Member;
  foreign: Clinic;
  /** The clock's instant: 10:xx in the branches' zone. */
  start: Date;
  /** 00:00 of the next day in the branches' zone. */
  dayEnd: Date;
}

export async function ratesWorld(seed: number): Promise<RatesWorld> {
  const start = new Date();
  const offset = ((10 - start.getUTCHours() + 36) % 24) - 12;
  const zone =
    offset === 0 ? 'Etc/GMT' : `Etc/GMT${offset > 0 ? '-' : '+'}${String(Math.abs(offset))}`;
  const dayEnd = new Date(
    (Math.floor((start.getTime() + offset * HOUR) / DAY) + 1) * DAY - offset * HOUR,
  );
  const world = await teamWorld(new FixedClock(start), seed, { clinicType: 'multi_branch' });
  const clinic = await world.clinic();
  const second = await addBranch(clinic.clinicId, 'فرع العزيزية');
  const at = (role: 'receptionist' | 'doctor' | 'assistant' | 'accountant', branchId: string) =>
    activeMember(world, clinic, [{ role, branchId }]);
  const members = {
    desk: await at('receptionist', clinic.branchId),
    doctor: await at('doctor', clinic.branchId),
    assistant: await at('assistant', clinic.branchId),
    accountant: await at('accountant', clinic.branchId),
    deskOfSecond: await at('receptionist', second),
  };
  const foreign = await world.clinic();
  for (const [branchId, cookie] of [
    [clinic.branchId, clinic.owner.cookie],
    [second, clinic.owner.cookie],
    [foreign.branchId, foreign.owner.cookie],
  ] as const) {
    const res = await patch(world.app, `/branches/${branchId}`, { timeZone: zone }, cookie);
    if (res.statusCode !== 200) throw new Error(`zone: ${String(res.statusCode)} ${res.body}`);
  }
  return { world, clinic, second, foreign, start, dayEnd, ...members };
}

interface ErrorOf {
  code: string;
  details?: { path: string; reason?: string }[];
  previous?: string;
  changePct?: string;
  confirmPct?: string;
}

export const errorOf = (res: LightMyRequestResponse) => res.json<{ error: ErrorOf }>().error;
export const reasonOf = (res: LightMyRequestResponse) => errorOf(res).details?.[0]?.reason;

export const tileOf = (body: RatesNow, currency: string): RateNow | undefined =>
  body.rates.find((r) => r.currency === currency);
