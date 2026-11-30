// Helpers for the A-04-03 part 2 tests: leave, extra shifts and closures
// (`/scheduling/exceptions`) and a doctor's resolved shifts (`/scheduling/shifts`).
import type { LightMyRequestResponse } from 'fastify';
import { del } from '../entitlements/support.ts';
import type { TestApp } from '../support.ts';
import { get, patch, post } from './support.ts';

export interface ExceptionBody {
  id: string;
  kind: 'leave' | 'extra' | 'closure';
  branchId: string | null;
  memberId: string | null;
  doctorName: string | null;
  from: string;
  to: string;
  startTime: string | null;
  endTime: string | null;
  mode: 'slot' | 'queue' | null;
  stepMinutes: number | null;
  capacity: number | null;
  reasonKey: string | null;
  reasonText: string | null;
  inactive: boolean;
  createdByName: string | null;
  createdAt: string;
  updatedAt: string;
  removedAt: string | null;
}

export interface ResolvedBody {
  date: string;
  start: string;
  end: string;
  startTime: string;
  endTime: string;
  mode: 'slot' | 'queue';
  stepMinutes: number | null;
  capacity: number | null;
  source: 'week' | 'extra';
}

const empty = {
  memberId: null,
  startTime: null,
  endTime: null,
  mode: null,
  stepMinutes: null,
  capacity: null,
  reasonKey: null,
  reasonText: null,
};

/** A whole-day leave from `from` to `to` (one day by default). */
export const leave = (
  branchId: string,
  memberId: string,
  from: string,
  extra: Record<string, unknown> = {},
) => ({
  ...empty,
  branchId,
  kind: 'leave',
  memberId,
  from,
  to: from,
  reasonKey: 'travel',
  ...extra,
});

/** An extra slot shift on one date. */
export const extraShift = (
  branchId: string,
  memberId: string,
  date: string,
  startTime: string,
  endTime: string,
  extra: Record<string, unknown> = {},
) => ({
  ...empty,
  branchId,
  kind: 'extra',
  memberId,
  from: date,
  to: date,
  startTime,
  endTime,
  mode: 'slot',
  ...extra,
});

/** A whole-day closure of the branch. */
export const closure = (branchId: string, from: string, extra: Record<string, unknown> = {}) => ({
  ...empty,
  branchId,
  kind: 'closure',
  from,
  to: from,
  reasonKey: 'holiday',
  ...extra,
});

export function postException(
  app: TestApp,
  cookie: string,
  body: Record<string, unknown>,
): Promise<LightMyRequestResponse> {
  return post(app, '/scheduling/exceptions', body, cookie);
}

export async function addException(
  app: TestApp,
  cookie: string,
  body: Record<string, unknown>,
): Promise<ExceptionBody> {
  const res = await postException(app, cookie, body);
  if (res.statusCode !== 201) throw new Error(`exception: ${String(res.statusCode)} ${res.body}`);
  return res.json<ExceptionBody>();
}

export function patchException(
  app: TestApp,
  cookie: string,
  id: string,
  body: Record<string, unknown>,
): Promise<LightMyRequestResponse> {
  return patch(app, `/scheduling/exceptions/${id}`, body, cookie);
}

export function removeException(
  app: TestApp,
  cookie: string,
  id: string,
  expectedUpdatedAt: string,
): Promise<LightMyRequestResponse> {
  return del(app, `/scheduling/exceptions/${id}?expectedUpdatedAt=${expectedUpdatedAt}`, cookie);
}

export async function listExceptions(
  app: TestApp,
  cookie: string,
  query: string,
): Promise<{ timeZone: string; items: ExceptionBody[]; total: number }> {
  const res = await get(app, `/scheduling/exceptions?${query}`, cookie);
  if (res.statusCode !== 200) throw new Error(`exceptions: ${String(res.statusCode)} ${res.body}`);
  return res.json<{ timeZone: string; items: ExceptionBody[]; total: number }>();
}

export function getShifts(
  app: TestApp,
  cookie: string,
  query: { branchId: string; doctorId: string; from: string; to: string },
): Promise<LightMyRequestResponse> {
  const q = `branchId=${query.branchId}&doctorId=${query.doctorId}&from=${query.from}&to=${query.to}`;
  return get(app, `/scheduling/shifts?${q}`, cookie);
}

export async function readShifts(
  app: TestApp,
  cookie: string,
  query: { branchId: string; doctorId: string; from: string; to: string },
): Promise<ResolvedBody[]> {
  const res = await getShifts(app, cookie, query);
  if (res.statusCode !== 200) throw new Error(`shifts: ${String(res.statusCode)} ${res.body}`);
  return res.json<{ timeZone: string; shifts: ResolvedBody[] }>().shifts;
}
