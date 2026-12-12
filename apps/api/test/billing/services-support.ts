// Helpers of the A-06-04a price-list tests: a service added and changed through the API, and the
// error figures of `name_taken` and `code_taken`. The world is the rates world (two branches, a
// member per role, a desk in the second branch, a second clinic).
import { ServiceSaved } from '@shifa/contracts';
import type { LightMyRequestResponse } from 'fastify';
import { post, put } from '../scheduling/support.ts';
import type { TestApp } from '../support.ts';

export interface ServiceError {
  code: string;
  details?: { path: string; reason?: string }[];
  existingName?: string;
  serviceId?: string;
  serviceCode?: string | null;
  stale?: { updatedAt: string; updatedByName: string | null };
}

export const serviceError = (res: LightMyRequestResponse) =>
  res.json<{ error: ServiceError }>().error;
export const serviceReason = (res: LightMyRequestResponse) =>
  serviceError(res).details?.[0]?.reason;

let n = 0;

/** A body with a fresh name: SYP 1,500.00 unless given. */
export function serviceBody(extra: Record<string, unknown> = {}): Record<string, unknown> {
  n += 1;
  return { name: `خدمة تجريبية ${String(n)}`, currency: 'SYP', price: '150000', ...extra };
}

export async function createService(
  app: TestApp,
  cookie: string,
  extra: Record<string, unknown> = {},
): Promise<ServiceSaved> {
  const res = await post(app, '/billing/services', serviceBody(extra), cookie);
  if (res.statusCode !== 201) throw new Error(`service: ${String(res.statusCode)} ${res.body}`);
  return ServiceSaved.parse(res.json());
}

export async function updateService(
  app: TestApp,
  cookie: string,
  service: { id: string; version: number },
  body: Record<string, unknown>,
): Promise<ServiceSaved> {
  const res = await put(
    app,
    `/billing/services/${service.id}`,
    { expectVersion: service.version, ...body },
    cookie,
  );
  if (res.statusCode !== 200) throw new Error(`update: ${String(res.statusCode)} ${res.body}`);
  return ServiceSaved.parse(res.json());
}
