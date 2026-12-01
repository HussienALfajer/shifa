// The week editor's words and choices (moved out of `week-editor.tsx`, slice A-04-08 part 1):
// which week opens first, the week's badge («سارٍ منذ 1/9», «تغيير مجدول 2/1», «مؤقت حتى 9/3»)
// and the doctor's other branches as one line.
import type { Schedule } from '../data.ts';
import { shortDate } from '../format.ts';
import { type SchedulingText, WEEKDAY_WORD } from '../text.ts';

export type Version = 'current' | 'pending' | 'temporary';

/** The temporary week when there is one, else the current, else the scheduled change. */
export function firstVersion(s: Schedule): Version {
  if (s.temporary) return 'temporary';
  if (s.current) return 'current';
  return s.pending ? 'pending' : 'current';
}

export const weekOf = (s: Schedule, v: Version) =>
  v === 'pending' ? s.pending : v === 'temporary' ? s.temporary : s.current;

export function weekBadge(text: SchedulingText, s: Schedule, today: string) {
  if (s.pending) {
    return {
      tone: 'info' as const,
      label: text('badgePending', { date: shortDate(s.pending.effectiveFrom, today) }),
    };
  }
  if (s.temporary?.effectiveUntil) {
    return {
      tone: 'warning' as const,
      label: text('badgeTemporary', { date: shortDate(s.temporary.effectiveUntil, today) }),
    };
  }
  if (s.current) {
    return {
      tone: 'success' as const,
      label: text('badgeCurrent', { date: shortDate(s.current.effectiveFrom, today) }),
    };
  }
  return null;
}

/** The other branch's shifts as one line («فرع الجميلية: الثلاثاء 17:00–20:00»). */
export function otherLine(text: SchedulingText, s: Schedule): string {
  return s.otherBranches
    .map(
      (b) =>
        `${b.branchName}: ${b.shifts
          .map((x) => `${text(WEEKDAY_WORD[x.weekday] ?? 'daySat')} ${x.start}–${x.end}`)
          .join('، ')}`,
    )
    .join(' · ');
}
