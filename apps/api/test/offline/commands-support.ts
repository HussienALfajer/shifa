// Helpers for the A-05-09 upload tests: the route, a command of a type with its payload and the
// device's time, a reception device bound to a member's session, the answer checked against its
// contract, the clinic's stored results and upload audit rows read as the superuser.
import { randomBytes, randomUUID } from 'node:crypto';
import {
  type OfflineCommandResult,
  OfflineCommandsResult,
  type OfflineCommandType,
} from '@shifa/contracts';
import { auditEvent, offlineCommand } from '@shifa/db';
import { superuserDb, workerDatabaseName } from '@shifa/db/testing';
import { and, asc, eq } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { type DayWorld, post, registered } from '../queue/support.ts';

export interface Cmd {
  commandId: string;
  type: OfflineCommandType;
  payload: Record<string, unknown>;
  deviceTime: string;
}

/** A command made now (or at `deviceTime`), with a fresh id. */
export const cmd = (
  w: DayWorld,
  type: OfflineCommandType,
  payload: Record<string, unknown>,
  deviceTime = w.clock.now().toISOString(),
): Cmd => ({ commandId: randomUUID(), type, payload, deviceTime });

/** A token the device prints offline for `date`: `p`, the date, then 22 random characters. */
export const provisionalToken = (date: string) =>
  `p${date.replaceAll('-', '')}${randomBytes(16).toString('base64url')}`;

export const uploadOf = (
  w: DayWorld,
  cookie: string,
  deviceId: string,
  commands: readonly Cmd[],
  extra: { sentAt?: string } = {},
) => post(w.world.app, '/offline/commands', { deviceId, commands, ...extra }, cookie);

/** The answer of an upload that must succeed (200), checked against its contract. */
export function uploaded(res: LightMyRequestResponse): OfflineCommandsResult {
  if (res.statusCode !== 200) throw new Error(`upload: ${String(res.statusCode)} ${res.body}`);
  return OfflineCommandsResult.parse(res.json());
}

/** Uploads and answers the results in order. */
export async function sync(
  w: DayWorld,
  cookie: string,
  deviceId: string,
  commands: readonly Cmd[],
): Promise<OfflineCommandResult[]> {
  return uploaded(await uploadOf(w, cookie, deviceId, commands)).results;
}

/** One command's result (a single upload). */
export async function one(
  w: DayWorld,
  cookie: string,
  deviceId: string,
  command: Cmd,
): Promise<OfflineCommandResult> {
  const [result] = await sync(w, cookie, deviceId, [command]);
  if (!result) throw new Error('no result');
  return result;
}

/** A reception device bound to the member's session; its id. */
export async function deviceOf(w: DayWorld, cookie: string, label: string): Promise<string> {
  return (await registered(w.world.app, cookie, label)).deviceId;
}

const db = () => superuserDb(workerDatabaseName());

/** The clinic's stored results. */
export function storedOf(tenantId: string) {
  return db().select().from(offlineCommand).where(eq(offlineCommand.tenantId, tenantId));
}

/** The clinic's upload audit rows, oldest first. */
export function syncAudit(tenantId: string) {
  return db()
    .select()
    .from(auditEvent)
    .where(and(eq(auditEvent.tenantId, tenantId), eq(auditEvent.event, 'queue.offline_synced')))
    .orderBy(asc(auditEvent.at));
}

/** A result's parts that a repeat must answer the same (its outcome aside). */
export const sameAs = (r: OfflineCommandResult) => ({
  commandId: r.commandId,
  remaps: r.remaps,
  conflict: r.conflict,
  notice: r.notice,
  duplicateOf: r.duplicateOf,
  rejected: r.rejected,
});
