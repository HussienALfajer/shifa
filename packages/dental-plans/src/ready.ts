// Shifa's ready list whole (ready-kinds.ts says what it is), and one of it by its key.
import type { ReadyTreatment } from './ready-kinds.ts';
import { OTHERS } from './ready-others.ts';
import { REPAIRS } from './ready-repairs.ts';

export { READY_GROUPS, type ReadyGroup, type ReadyTreatment } from './ready-kinds.ts';

export const READY: readonly ReadyTreatment[] = [...REPAIRS, ...OTHERS];
const BY_KEY = new Map(READY.map((r) => [r.key, r]));
export const readyTreatment = (key: string): ReadyTreatment | undefined => BY_KEY.get(key);
