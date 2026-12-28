// What became of a mouth that was sent to the patient's app.
import type { Mouth } from './mouth.ts';

export interface Release {
  state: 'none' | 'sent' | 'withdrawn';
  /** What was sent, as it was then. */
  copy: Mouth | undefined;
  at: string;
  /** When the patient opened it. */
  opened: string | undefined;
  versions: number;
}
export const NOT_SENT: Release = {
  state: 'none',
  copy: undefined,
  at: '',
  opened: undefined,
  versions: 0,
};
