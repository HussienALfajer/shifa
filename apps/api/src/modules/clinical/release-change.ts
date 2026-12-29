// One change of a release (spec A-11b criterion 22; slices A-11b-03, B-01-06): once for its command,
// over the version its doctor read.
import type { ClinicalCommandKind, Tx } from '@shifa/db';
import { ApiError } from '../../platform/errors.ts';
import { namesByUser } from '../appointments/index.ts';
import { findRelease, type ReleaseOf, type ReleaseRow } from './release-store.ts';
import type { ClinicalWho } from './visit-access.ts';
import { type heldCommand, keepCommand } from './visit-store.ts';

/** A write of one release: its command, the subject it is on and the version it was read at. */
export interface Change {
  readonly commandId: string;
  readonly kind: ClinicalCommandKind;
  readonly targetId: string;
  readonly expectVersion: number;
  readonly hash: string;
}

/**
 * Runs `write` on the release as it is, once for a command: 409 `command_id_taken` for another use
 * of it, `stale` with who changed the release when it was read at another version.
 */
export async function changeRelease(
  tx: Tx,
  { scope: { tenantId, userId } }: ClinicalWho,
  { commandId, kind, targetId, expectVersion, hash }: Change,
  command: Awaited<ReturnType<typeof heldCommand>>,
  of: ReleaseOf,
  write: (before: ReleaseRow | undefined) => Promise<ReleaseRow | undefined>,
): Promise<ReleaseRow | undefined> {
  const before = await findRelease(tx, of);
  if (command) {
    const same =
      command.kind === kind &&
      command.targetId === targetId &&
      command.userId === userId &&
      command.result.body === hash;
    if (!same) throw new ApiError(409, 'command_id_taken');
    return before;
  }
  if ((before?.version ?? 0) !== expectVersion) {
    if (!before) throw new ApiError(409, 'stale');
    const names = await namesByUser(tx, [before.by]);
    throw ApiError.stale({
      updatedAt: before.at.toISOString(),
      updatedByName: names.get(before.by) ?? null,
    });
  }
  const row = await write(before);
  const result = { body: hash };
  await keepCommand(tx, { tenantId, id: commandId, kind, targetId, result, userId });
  return row;
}
