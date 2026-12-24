// The waiting-room screen's rules (spec A-05 criteria 17, 19, 45; drawing A05Tv; improvements 23,
// 24, 25): pure, so the timings and the call queue are tested without a screen.
import type { PlayList, ScreenCall, ScreenColumn, ScreenState } from '@shifa/contracts';

export const TV_RULES = {
  /** Columns on one page; more alternate (G18, I24). */
  pageSize: 4,
  pageMs: 10_000,
  /** A call fills the screen this long (criterion 17). */
  flashMs: 8000,
  /** «اختبار» stays this long (I9). */
  testMs: 3000,
  /** A call older than this (by the server's clock) is never flashed. */
  callMaxAgeMs: 60_000,
  /** Calls in «آخر النداءات». */
  stripCalls: 5,
  /** The picture moves a few pixels this often (I25). */
  burnInMs: 180_000,
  /** Reads while the socket is down (criterion 19's fallback). */
  pollMs: 15_000,
  /** Reads while the socket is up, so the screen shows «متصلة» on the strip (A-05-06). */
  liveReadMs: 60_000,
  /** Down this long before the screen polls and shows the dot. */
  downBeforePollMs: 5000,
  /** The pairing code is polled this often (contract row "Waiting for the owner"). */
  pairPollMs: 3000,
  /** A refused pairing-code request (429) is tried again after this. */
  pairRetryMs: 30_000,
  /** The tier-1 window says hello this often; the reception counts it open meanwhile. */
  helloMs: 10_000,
  /** No realtime token (503 or no network): ask again this often while polling. */
  tokenRetryMs: 60_000,
} as const;

/** Pages of `size` columns. */
export function pageCount(columns: readonly ScreenColumn[], size: number = TV_RULES.pageSize) {
  return Math.max(1, Math.ceil(columns.length / size));
}

export function pageOf<T>(columns: readonly T[], page: number, size: number = TV_RULES.pageSize) {
  const pages = Math.max(1, Math.ceil(columns.length / size));
  const at = ((page % pages) + pages) % pages;
  return columns.slice(at * size, at * size + size);
}

/**
 * Calls not yet shown and at most a minute old by the state's own clock, oldest first; not one
 * taken back, nor one this screen already said or an offline device brought in late (A-10-03).
 */
export function freshCalls(state: ScreenState, seen: ReadonlySet<string>): ScreenCall[] {
  const now = Date.parse(state.now);
  return state.lastCalls
    .filter((c) => !c.undone && !c.reported && !seen.has(c.callId))
    .filter((c) => now - Date.parse(c.at) <= TV_RULES.callMaxAgeMs)
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

/** «آخر النداءات»: the newest that stand (the state also holds those of the last minute). */
export function stripCalls(state: ScreenState): ScreenCall[] {
  return state.lastCalls.filter((c) => !c.undone).slice(0, TV_RULES.stripCalls);
}

/** Nobody is called and no column is live: «لا دوام الآن». */
export function isQuiet(state: ScreenState): boolean {
  return !state.columns.some((c) => c.state === 'live' || c.nowNumber !== null);
}

const SHIFTS: readonly (readonly [number, number])[] = [
  [0, 0],
  [3, 2],
  [-2, 3],
  [-3, -2],
  [2, -3],
];

/** The picture's offset in pixels at a step of the burn-in cycle (never more than 4). */
export function burnIn(step: number): { x: number; y: number } {
  const [x, y] = SHIFTS[((step % SHIFTS.length) + SHIFTS.length) % SHIFTS.length] ?? [0, 0];
  return { x, y };
}

/** The TV unit's scale: 1 at 1920×1080, 2/3 at 1280×720, as one picture in between. */
export function scaleFor(width: number, height: number): number {
  if (width <= 0 || height <= 0) return 1;
  return Math.round(Math.min(width / 1920, height / 1080) * 10_000) / 10_000;
}

/** A play list as the API or the reception sends it, checked before its clips are fetched. */
export function isPlayList(value: unknown): value is PlayList {
  if (typeof value !== 'object' || value === null) return false;
  const { packVersion, clips } = value as Partial<Record<keyof PlayList, unknown>>;
  if (typeof packVersion !== 'string' || typeof clips !== 'object' || clips === null) return false;
  // The hash becomes a path of the API.
  return Object.values(clips as Record<string, { sha256?: unknown } | null>).every(
    (clip) => typeof clip?.sha256 === 'string' && /^[0-9a-f]{64}$/.test(clip.sha256),
  );
}

/** A screen state as the API or the reception window sends it, checked before it is drawn. */
export function isScreenState(value: unknown): value is ScreenState {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Partial<Record<keyof ScreenState, unknown>>;
  return (
    typeof v.clinicName === 'string' &&
    typeof v.branchName === 'string' &&
    typeof v.timeZone === 'string' &&
    typeof v.now === 'string' &&
    Array.isArray(v.columns) &&
    v.columns.every((c) => typeof c === 'object' && c !== null && 'label' in c) &&
    Array.isArray(v.lastCalls)
  );
}
