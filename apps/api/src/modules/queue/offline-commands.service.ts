// Offline reception's upload (spec A-05 criteria 22–25, 27, 30; slice A-05-09; contract rows
// "Sync" and the offline command table). `queue.offline`, never in a support session (the
// controller). More than `maxBatch` commands: 413 `batch_too_large`. The body's device must be the
// session's (403 `device_mismatch`, nothing applied). Then each command, in upload order, in its
// own transaction:
// 1. the device's row locked (two uploads of one device run one after the other);
// 2. a result stored for its id answers again (`applied` → `replayed`; a conflict stays one);
// 3. its device time by the server's clock (`sentAt`) decides its day; a queue change of a day
//    that is over is the conflict `not_today`, money or a chart past its limit is `rejected`
//    `too_old` (offline-age.ts); a payload its type's schema refuses is `rejected`
//    `validation_failed` (audit PAT-02);
// 4. a savepoint, its online twin's core with the command's id and device time; the result row in
//    the same transaction as the move. A 409 of the core rolls back to the savepoint and stores
//    the conflict with who made the change that won (ids, named when answered); 400/403/404
//    store `rejected`; a transient failure (serialization, deadlock, lost connection) stops the
//    upload with 503, as does a statement timeout the first times (offline-slow.ts): the client
//    retries the rest with the same ids, nothing applied twice; any other failure is stored `rejected` `server_error` and logged, and the upload goes on (A-05-13,
//    backlog A-05-09 N5: one bad command never blocks the device's outbox).
// An id an online write kept first (its answer lost, then queued offline) answers `replayed`.
// One audit row per upload: `queue.offline_synced` with the device and counts only, written even
// when the upload stops (for the commands it applied); and one per billing command that saved
// nothing, with its code and cash (`billing.offline_refused`).
import { HttpException, Inject, Injectable, Logger } from '@nestjs/common';
import {
  OFFLINE_COMMAND_RULES,
  type OfflineCommand,
  type OfflineCommandEnvelope,
  type OfflineCommandsResult,
  OfflineConflictCode,
  type OfflineOutcome,
  type OfflineRejectedCode,
  type OfflineUpload,
  readOfflinePayload,
} from '@shifa/contracts';
import { auditEvent, type OfflineStoredResult, type Tx } from '@shifa/db';
import { TenantDb } from '../../access/index.ts';
import { CLOCK, type Clock } from '../../platform/clock.ts';
import {
  ApiError,
  describeError,
  errorClass,
  isTransientError,
  isUnavailable,
} from '../../platform/errors.ts';
import { isIdTaken, lastEventOf } from '../appointments/index.ts';
import { auditRefused, heldBillingCommand, OfflineRejection } from '../billing/index.ts';
import { isChartIdTaken } from '../patients/index.ts';
import type { Who } from './access.ts';
import { callById, lastCalls } from './call-store.ts';
import { clockOffset, correctedTime, dayOf } from './offline-age.ts';
import { OfflineApply, targetOf } from './offline-apply.ts';
import { DependsOnFailed } from './offline-registration.ts';
import {
  answerResults,
  EMPTY_RESULT,
  keptOnline,
  lockDevice,
  pruneResults,
  type StoredRow,
  storedResult,
  storeResult,
} from './offline-result-store.ts';
import { SlowCommands } from './offline-slow.ts';
import { sessionDevice } from './queue-store.ts';

type Failure =
  | { kind: 'conflict'; code: OfflineConflictCode; error: unknown }
  | { kind: 'rejected'; code: OfflineRejectedCode };

const CONFLICTS: ReadonlySet<string> = new Set(OfflineConflictCode.options);

const BILLING_TYPES: ReadonlySet<string> = new Set(['issue_invoice', 'pay', 'deposit', 'refund']);

/**
 * What a core's error means for the command; null: not the command's own failure. A billing
 * core's other 409 (a draft named, no rate for a currency met) is the command's
 * `validation_failed`: the device sent what the server cannot take.
 */
export function failureOf(err: unknown, billing = false): Failure | null {
  if (err instanceof DependsOnFailed) return { kind: 'rejected', code: 'depends_on_failed' };
  if (err instanceof OfflineRejection) return { kind: 'rejected', code: err.code };
  if (isIdTaken(err) || isChartIdTaken(err)) return { kind: 'rejected', code: 'command_id_taken' };
  if (err instanceof ApiError) {
    const code =
      err.code === 'invalid_transition' && err.appointmentStatus === 'cancelled'
        ? 'cancelled_online'
        : err.code;
    if (CONFLICTS.has(code)) {
      return { kind: 'conflict', code: code as OfflineConflictCode, error: err };
    }
    if (code === 'discount_above_limit') return { kind: 'rejected', code };
    if (code === 'command_id_taken' || code === 'patient_id_taken') {
      return { kind: 'rejected', code: 'command_id_taken' };
    }
  }
  if (err instanceof HttpException) {
    const status = err.getStatus();
    if (status === 400) return { kind: 'rejected', code: 'validation_failed' };
    if (status === 403) return { kind: 'rejected', code: 'forbidden' };
    if (status === 404) return { kind: 'rejected', code: 'not_found' };
    if (status === 409 && billing) return { kind: 'rejected', code: 'validation_failed' };
  }
  return null;
}

/** The online billing write a billing command's kind is the twin of. */
const KINDS: Record<string, readonly string[]> = {
  issue_invoice: ['invoice_issue', 'invoice_open'],
  pay: ['payment'],
  deposit: ['deposit'],
  refund: ['refund'],
};

/**
 * A billing command whose id a write already used online (A-06-08): the same member's write of
 * its kind answers `replayed` with what it wrote; another member's or kind's, or a queue write's,
 * is `command_id_taken`. Null: the id is new.
 */
async function keptBilling(
  tx: Tx,
  command: OfflineCommand,
  userId: string,
  queue: boolean,
): Promise<{ outcome: OfflineOutcome; result: OfflineStoredResult } | null> {
  const taken = {
    outcome: 'rejected' as const,
    result: { ...EMPTY_RESULT, rejected: { code: 'command_id_taken' } },
  };
  if (queue) return taken;
  const held = await heldBillingCommand(tx, command.commandId);
  if (!held) return null;
  if (held.userId !== userId || !KINDS[command.type]?.includes(held.kind)) return taken;
  const field = command.type === 'issue_invoice' ? 'invoiceId' : 'receiptId';
  return { outcome: 'replayed', result: { ...EMPTY_RESULT, [field]: held.targetId } };
}

@Injectable()
export class OfflineCommandsService {
  readonly #log = new Logger('OfflineCommands');
  readonly #slow = new SlowCommands();

  constructor(
    @Inject(TenantDb) private readonly tenants: TenantDb,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(OfflineApply) private readonly apply: OfflineApply,
  ) {}

  async upload(who: Who, body: OfflineUpload, requestId: string): Promise<OfflineCommandsResult> {
    if (body.commands.length > OFFLINE_COMMAND_RULES.maxBatch) {
      throw new ApiError(413, 'batch_too_large');
    }
    await this.tenants.run(who.scope, async (tx) => {
      const device = await sessionDevice(tx, who.principal.sessionId);
      if (device?.id !== body.deviceId) throw new ApiError(403, 'device_mismatch');
      await pruneResults(tx, this.clock.now());
    });
    const answered: { row: StoredRow; again: boolean }[] = [];
    let stopped = true;
    const received = this.clock.now();
    const offset = clockOffset(body.sentAt, received);
    try {
      for (const sent of body.commands) {
        const deviceTime = correctedTime(sent.deviceTime, offset, received);
        const command = { ...sent, deviceTime };
        answered.push(
          await this.tenants.run(who.scope, async (tx) => {
            const answer = await this.#one(tx, who, body.deviceId, command, requestId);
            const { outcome, result } = answer.row;
            if (!answer.again) {
              const { deviceId } = body;
              await auditRefused(tx, who.scope, { requestId, deviceId, command, outcome, result });
            }
            return answer;
          }),
        );
      }
      stopped = false;
    } finally {
      // Stopped by a transient failure: the commands applied before it are still audited.
      if (stopped && answered.length > 0) {
        await this.tenants
          .run(who.scope, (tx) => this.#audit(tx, who, body.deviceId, answered, requestId))
          .catch((err: unknown) => {
            this.#log.warn({ err: describeError(err) }, 'offline upload audit not written');
          });
      }
    }
    return this.tenants.run(who.scope, async (tx) => {
      await this.#audit(tx, who, body.deviceId, answered, requestId);
      return {
        serverTime: this.clock.now().toISOString(),
        results: await answerResults(tx, answered),
      };
    });
  }

  /** The upload's one audit row: the device and counts only. */
  async #audit(
    tx: Tx,
    who: Who,
    deviceId: string,
    answered: readonly { row: StoredRow; again: boolean }[],
    requestId: string,
  ): Promise<void> {
    // Each command counted once: a repeat as `replayed`, whatever its first outcome.
    const count = (o: OfflineOutcome) =>
      answered.filter(({ row, again }) => (o === 'replayed' ? again : !again && row.outcome === o))
        .length;
    await tx.insert(auditEvent).values({
      tenantId: who.scope.tenantId,
      actorId: who.scope.userId,
      targetId: deviceId,
      event: 'queue.offline_synced',
      requestId,
      data: {
        commands: answered.length,
        applied: count('applied'),
        replayed: count('replayed'),
        conflicts: count('conflict'),
        rejected: count('rejected'),
        remaps: answered.filter(({ row }) => Object.keys(row.result.remaps).length > 0).length,
      },
    });
  }

  /** One command in its own transaction (the caller's), under its device's lock. */
  async #one(
    tx: Tx,
    who: Who,
    deviceId: string,
    envelope: OfflineCommandEnvelope,
    requestId: string,
  ): Promise<{ row: StoredRow; again: boolean }> {
    if (!(await lockDevice(tx, deviceId))) throw new ApiError(403, 'device_mismatch');
    const userId = who.scope.userId;
    const stored = await storedResult(tx, envelope.commandId);
    if (stored) {
      // Another member's or device's id is never answered with its result.
      if (stored.userId !== userId || stored.deviceId !== deviceId) {
        const rejected = { ...EMPTY_RESULT, rejected: { code: 'command_id_taken' } };
        return { row: { ...stored, outcome: 'rejected', result: rejected }, again: false };
      }
      return { row: stored, again: true };
    }
    const store = (outcome: OfflineOutcome, result: OfflineStoredResult) =>
      storeResult(tx, {
        tenantId: who.scope.tenantId,
        deviceId,
        userId,
        command: envelope,
        outcome,
        result,
      }).then((row) => ({ row, again: false }));
    const now = this.clock.now();
    const dayAt = dayOf(envelope.type, envelope.deviceTime, now);
    if (dayAt === 'too_old') {
      return store('rejected', { ...EMPTY_RESULT, rejected: { code: 'too_old' } });
    }
    if (dayAt === 'not_today') {
      const conflict = { code: dayAt, byUserId: null, at: null, deviceId: null };
      return store('conflict', { ...EMPTY_RESULT, conflict });
    }
    const payload = readOfflinePayload(envelope.type, envelope.payload);
    if (payload === null) {
      return store('rejected', { ...EMPTY_RESULT, rejected: { code: 'validation_failed' } });
    }
    const command = { ...envelope, payload } as OfflineCommand;
    const online = await keptOnline(tx, command.commandId);
    if (BILLING_TYPES.has(command.type)) {
      const kept = await keptBilling(tx, command, userId, online);
      if (kept) return store(kept.outcome, kept.result);
    }
    try {
      const applied = await tx.transaction((sp) =>
        this.apply.apply(
          { tx: sp as unknown as Tx, who, requestId, dayAt, now, deviceId },
          command,
        ),
      );
      const { kept, ...written } = applied;
      const result = { ...written, conflict: kept ?? null, rejected: null };
      return await store(kept ? 'conflict' : online ? 'replayed' : 'applied', result);
    } catch (err) {
      const failure = failureOf(err, BILLING_TYPES.has(command.type));
      if (!failure) {
        if (isTransientError(err)) throw err;
        if (isUnavailable(err) && this.#slow.again(command.commandId)) throw err;
        // Would fail again on every retry: stored, so the outbox moves past it.
        // The class and SQLSTATE only: a query error's message can echo a chart's values.
        this.#log.error(
          { err: errorClass(err), commandId: command.commandId, type: command.type },
          'offline command failed',
        );
        return store('rejected', { ...EMPTY_RESULT, rejected: { code: 'server_error' } });
      }
      if (failure.kind === 'rejected') {
        return store('rejected', { ...EMPTY_RESULT, rejected: { code: failure.code } });
      }
      const detail = await conflictDetail(tx, command, failure.error);
      return store('conflict', { ...EMPTY_RESULT, conflict: { code: failure.code, ...detail } });
    }
  }
}

/**
 * Who made the change a command met, when, from which device (ids): the call that won for
 * `already_called`; else the appointment's latest history row; else the occurrence's last call.
 */
async function conflictDetail(
  tx: Tx,
  command: OfflineCommand,
  error: unknown,
): Promise<{ byUserId: string | null; at: string | null; deviceId: string | null }> {
  const none = { byUserId: null, at: null, deviceId: null };
  if (error instanceof ApiError && error.call) {
    const call = await callById(tx, error.call.callId);
    if (call) return { byUserId: call.calledBy, at: iso(call.at), deviceId: call.deviceId };
  }
  const target = targetOf(command);
  // A `next`'s named patient is not checked against the member's reach before its conflict:
  // only the queue's own last call is answered for it.
  if (target.appointmentId && command.type !== 'next') {
    const last = await lastEventOf(tx, target.appointmentId);
    return last ? { byUserId: last.by, at: iso(last.at), deviceId: last.deviceId } : none;
  }
  if (target.queueId) {
    const call = (await lastCalls(tx, [target.queueId])).get(target.queueId);
    return call ? { byUserId: call.calledBy, at: iso(call.at), deviceId: call.deviceId } : none;
  }
  return none;
}

const iso = (at: Date | string) => new Date(at).toISOString();
