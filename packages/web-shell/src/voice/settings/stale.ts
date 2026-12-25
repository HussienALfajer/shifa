// «عدّلها غيرك» on «الصوت» (slice A-10-05; spec A-10 criterion 27): what somebody else saved while this page
// had changes of its own, line by line, beside what is here. Pure.
import type { VoiceSettings } from '@shifa/contracts';
import { type Draft, draftOf, type Patch, screenKey } from './draft.ts';

export type StaleLine =
  | { what: 'enabled'; theirs: boolean; mine: boolean | null }
  | { what: 'times' | 'volume'; theirs: number; mine: number | null }
  | { what: 'periods'; theirs: Draft['periods']; mine: Draft['periods'] | null }
  | { what: 'room'; id: string; name: string; theirs: string | null; mine: string | null | false }
  | {
      what: 'screen';
      id: string;
      name: string | null;
      theirs: { speaks: boolean; correction: number };
      mine: { speaks: boolean; correction: number } | null;
    };

const periodsWord = (periods: Draft['periods']) =>
  periods.map((p) => `${p.from ?? ''}-${p.to ?? ''}-${p.silent ? '' : String(p.volume)}`).join();

/** What they changed since `basis`; `mine` is null (a room's: false) where this page did not. */
export function staleLines(basis: VoiceSettings, theirs: VoiceSettings, patch: Patch): StaleLine[] {
  const mine = draftOf(basis, patch);
  const now = draftOf(theirs, {});
  const lines: StaleLine[] = [];
  if (basis.enabled !== theirs.enabled)
    lines.push({ what: 'enabled', theirs: theirs.enabled, mine: patch.enabled ?? null });
  for (const what of ['times', 'volume'] as const) {
    if (basis[what] !== theirs[what])
      lines.push({ what, theirs: theirs[what], mine: patch[what] ?? null });
  }
  if (periodsWord(draftOf(basis, {}).periods) !== periodsWord(now.periods))
    lines.push({
      what: 'periods',
      theirs: now.periods,
      mine: patch.periods ? mine.periods : null,
    });
  for (const room of theirs.rooms) {
    const before = basis.rooms.find((r) => r.roomId === room.roomId);
    if (!before || before.phraseKey === room.phraseKey) continue;
    const set = patch.rooms?.[room.roomId];
    lines.push({
      what: 'room',
      id: room.roomId,
      name: room.name,
      theirs: room.phraseKey,
      mine: set === undefined ? false : set,
    });
  }
  for (const { screenId, name, speaks, correction } of theirs.screens) {
    const id = screenKey(screenId);
    const before = basis.screens.find((s) => s.screenId === screenId);
    if (!before || (before.speaks === speaks && before.correction === correction)) continue;
    lines.push({
      what: 'screen',
      id,
      name,
      theirs: { speaks, correction },
      mine: patch.screens?.[id] ?? null,
    });
  }
  return lines;
}
