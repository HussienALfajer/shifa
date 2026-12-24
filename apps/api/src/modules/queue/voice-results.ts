// What a screen, or the reception's window, says it did with the calls, and how its sound is (spec
// A-10 criteria 21, 22; slice A-10-03). A result is written once per screen and call: a second one
// changes nothing. A call it does not show, of another branch, clinic or day, is ignored and never
// answered for (the caller learns nothing of it). A new result tells the staff channel; the sound
// does when it changed enough to be seen. In the caller's transaction (RLS).
import type { ScreenVoiceReport } from '@shifa/contracts';
import { queueCallResult, queueVoiceScreen, type Tx } from '@shifa/db';
import { and, eq, isNull } from 'drizzle-orm';
import { signal } from '../realtime/index.ts';
import type { ScreenRow } from './screens-store.ts';
import { type DayCall, todaysCalls } from './voice-heard.ts';
import { shows } from './voice-state.ts';

/** A device may report this often: each call, and its sound now and then. */
export const VOICE_REPORT_LIMITS = { reports: 60, windowMs: 60_000 } as const;
/** A download is told in steps, not at every clip. */
const PERCENT_STEP = 10;

export interface Reporter {
  tenantId: string;
  branchId: string;
  /** Null: the reception's window. */
  screen: ScreenRow | null;
}

/** How many of the results named a call that is not the reporter's. */
export async function writeReport(
  tx: Tx,
  from: Reporter,
  report: ScreenVoiceReport,
  now: Date,
): Promise<number> {
  const calls: DayCall[] =
    report.results.length === 0 ? [] : await todaysCalls(tx, from.branchId, now);
  const byId = new Map(calls.map((c) => [c.id, c]));
  let ignored = 0;
  let told: string | null = null;
  for (const { callId, result, reason, at } of report.results) {
    const call = byId.get(callId.toLowerCase());
    if (!call || !shows(from.screen, call)) {
      ignored += 1;
      continue;
    }
    // The device's clock, held between the call and now.
    const said = Math.min(Math.max(Date.parse(at), call.at.getTime()), now.getTime());
    const [written] = await tx
      .insert(queueCallResult)
      .values({
        tenantId: from.tenantId,
        callId: call.id,
        screenId: from.screen?.id ?? null,
        result,
        reason,
        at: new Date(said),
      })
      .onConflictDoNothing()
      .returning({ id: queueCallResult.id });
    if (written) told = call.id;
  }
  // One signal a report: it only tells the readers to read again.
  if (told !== null) {
    await signal(tx, from.tenantId, from.branchId, { kind: 'call_result', callId: told });
  }
  await writeSound(tx, from, report.sound, now);
  return ignored;
}

async function writeSound(
  tx: Tx,
  from: Reporter,
  sound: ScreenVoiceReport['sound'],
  now: Date,
): Promise<void> {
  const screenId = from.screen?.id ?? null;
  const [was] = await tx
    .select()
    .from(queueVoiceScreen)
    .where(
      and(
        eq(queueVoiceScreen.branchId, from.branchId),
        screenId === null
          ? isNull(queueVoiceScreen.screenId)
          : eq(queueVoiceScreen.screenId, screenId),
      ),
    );
  const percent = sound.state === 'downloading' ? sound.percent : null;
  const set = { sound: sound.state, percent, packVersion: sound.packVersion, soundAt: now };
  await tx
    .insert(queueVoiceScreen)
    .values({ tenantId: from.tenantId, branchId: from.branchId, screenId, ...set })
    .onConflictDoUpdate({
      target: [queueVoiceScreen.tenantId, queueVoiceScreen.branchId, queueVoiceScreen.screenId],
      set,
    });
  const moved =
    was?.sound !== sound.state ||
    was.packVersion !== sound.packVersion ||
    Math.floor((was.percent ?? 0) / PERCENT_STEP) !== Math.floor((percent ?? 0) / PERCENT_STEP);
  if (moved) {
    await signal(tx, from.tenantId, from.branchId, { kind: 'screens', version: now.getTime() });
  }
}
