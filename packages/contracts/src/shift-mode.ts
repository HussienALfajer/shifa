// A shift's mode (spec A-04 criterion 4), on its own so the queue card (queue-card.ts), which the
// error envelope carries with 409 `stale` (A-05-03), needs no module that imports errors.ts.
import { z } from 'zod';

/** «بالوقت» or «بأرقام الدور» (criterion 4). */
export const SHIFT_MODES = ['slot', 'queue'] as const;
export const ShiftMode = z.enum(SHIFT_MODES).meta({ id: 'ShiftMode' });
export type ShiftMode = z.infer<typeof ShiftMode>;

/** `HH:mm` with hours 00–29: past `24:00` is the reason `after_midnight`, not a format error. */
const CLOCK = /^([01]\d|2\d):[0-5]\d$/;
export const WallTime = z
  .string()
  .regex(CLOCK)
  .meta({ id: 'WallTime', description: 'A wall-clock time `HH:mm` of the branch’s zone.' });
