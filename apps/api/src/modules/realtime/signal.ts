// The outbox writer (spec A-05 criteria 19, 20; slice A-05-05; ADR-0015): a change writes its
// signal in its own transaction, so a rolled-back change leaves none. The payload is parsed
// against the strict contract schema first (ids, numbers and kinds only, never personal data).
import {
  type RealtimeSignal,
  type ScreenChannelSignal,
  ScreenChannelSignal as ScreenSchema,
  RealtimeSignal as SignalSchema,
} from '@shifa/contracts';
import { realtimeOutbox, type Tx } from '@shifa/db';

/** The staff channel of a branch: `queue:<tenant>:<branch>`. */
export const queueChannel = (tenantId: string, branchId: string): string =>
  `queue:${tenantId}:${branchId}`;

let written = false;

/** A signal was written by another writer of this module. */
export function noteWritten(): void {
  written = true;
}

/** True once since the last call when some request wrote a signal (the relay's nudge). */
export function takeWritten(): boolean {
  const was = written;
  written = false;
  return was;
}

/** A waiting-room screen's own channel: `screen:<tenant>:<screen>` (A-05-06). */
export const screenChannel = (tenantId: string, screenId: string): string =>
  `screen:${tenantId}:${screenId}`;

/** Writes one signal for each of `screenIds`' channels in the caller's transaction. */
export async function screenSignal(
  tx: Tx,
  tenantId: string,
  screenIds: readonly string[],
  payload: ScreenChannelSignal,
): Promise<void> {
  if (screenIds.length === 0) return;
  const parsed = ScreenSchema.parse(payload);
  await tx.insert(realtimeOutbox).values(
    screenIds.map((id) => ({
      tenantId,
      channel: screenChannel(tenantId, id),
      payload: parsed,
    })),
  );
  written = true;
}

/** An open visit's channel, or a chart's: `clinical:<tenant>:<id>` (A-07-02, A-07-09). */
export const visitChannel = (tenantId: string, id: string): string => `clinical:${tenantId}:${id}`;

/** Tells a visit's open screens that it changed, in the caller's transaction (A-07-02). */
export async function visitSignal(
  tx: Tx,
  tenantId: string,
  visitId: string,
  version: number,
): Promise<void> {
  const payload = SignalSchema.parse({ kind: 'clinical.visit', visitId, version });
  await tx
    .insert(realtimeOutbox)
    .values({ tenantId, channel: visitChannel(tenantId, visitId), payload });
  written = true;
}

/** Tells a visit's open screens that one of its prescriptions changed (A-08-03). */
export async function prescriptionSignal(
  tx: Tx,
  tenantId: string,
  of: { visitId: string; prescriptionId: string; version: number },
): Promise<void> {
  const { visitId } = of;
  const payload = SignalSchema.parse({ kind: 'clinical.prescription', ...of });
  await tx
    .insert(realtimeOutbox)
    .values({ tenantId, channel: visitChannel(tenantId, visitId), payload });
  written = true;
}

/**
 * Tells the open screens of a chart and of `visitIds` that the chart's attachments changed, in the
 * caller's transaction (A-07-09). A chart's channel is named as a visit's: both are ids.
 */
export async function attachmentSignal(
  tx: Tx,
  tenantId: string,
  patientId: string,
  visitIds: readonly string[] = [],
): Promise<void> {
  const payload = SignalSchema.parse({ kind: 'clinical.attachment', patientId });
  await tx.insert(realtimeOutbox).values(
    [patientId, ...new Set(visitIds)].map((id) => ({
      tenantId,
      channel: visitChannel(tenantId, id),
      payload,
    })),
  );
  written = true;
}

/** A member's own channel: `member:<tenant>:<membership>`; no branch is needed (A-09-02). */
export const memberChannel = (tenantId: string, memberId: string): string =>
  `member:${tenantId}:${memberId}`;

/** Writes one signal for each of `memberIds`' own channels in the caller's transaction. */
export async function memberSignal(
  tx: Tx,
  tenantId: string,
  memberIds: readonly string[],
  payload: RealtimeSignal,
): Promise<void> {
  if (memberIds.length === 0) return;
  const parsed = SignalSchema.parse(payload);
  await tx.insert(realtimeOutbox).values(
    memberIds.map((id) => ({
      tenantId,
      channel: memberChannel(tenantId, id),
      payload: parsed,
    })),
  );
  written = true;
}

/** Writes one signal for the branch's staff channel in the caller's transaction. */
export async function signal(
  tx: Tx,
  tenantId: string,
  branchId: string,
  payload: RealtimeSignal,
): Promise<void> {
  const parsed = SignalSchema.parse(payload);
  await tx
    .insert(realtimeOutbox)
    .values({ tenantId, channel: queueChannel(tenantId, branchId), payload: parsed });
  written = true;
}
