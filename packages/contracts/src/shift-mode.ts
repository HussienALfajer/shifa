// A shift's mode (spec A-04 criterion 4), on its own so the queue card (queue-card.ts), which the
// error envelope carries with 409 `stale` (A-05-03), needs no module that imports errors.ts.
import { z } from 'zod';

/** «بالوقت» or «بأرقام الدور» (criterion 4). */
export const SHIFT_MODES = ['slot', 'queue'] as const;
export const ShiftMode = z.enum(SHIFT_MODES).meta({ id: 'ShiftMode' });
export type ShiftMode = z.infer<typeof ShiftMode>;
