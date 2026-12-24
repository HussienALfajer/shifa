// Whether a screen speaks once it is paired (spec A-10 criterion 26; slice A-10-03): the first
// screen paired in a branch does, a later one only shows until the owner changes it, and a screen
// paired again (a new TV in its place) keeps what it had. What the old TV said of its sound goes.
import { queueVoiceScreen, type Tx } from '@shifa/db';
import type { ScreenRow } from './screens-store.ts';
import { playersOf } from './voice-state.ts';

/** Read before the pairing is written: `row` as it was. */
export async function speaksOnPairing(tx: Tx, row: ScreenRow): Promise<boolean> {
  const paired = (await playersOf(tx, row.branchId)).filter((p) => p.screen !== null);
  return paired.find((p) => p.screen?.id === row.id)?.speaks ?? paired.length === 0;
}

export async function writePairedVoice(
  tx: Tx,
  row: ScreenRow,
  speaks: boolean,
  now: Date,
): Promise<void> {
  const set = {
    speaks,
    speaksSince: now,
    sound: null,
    percent: null,
    packVersion: null,
    soundAt: null,
  };
  await tx
    .insert(queueVoiceScreen)
    .values({ tenantId: row.tenantId, branchId: row.branchId, screenId: row.id, ...set })
    .onConflictDoUpdate({
      target: [queueVoiceScreen.tenantId, queueVoiceScreen.branchId, queueVoiceScreen.screenId],
      set,
    });
}
