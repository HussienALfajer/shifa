// One request of what was recorded on the teeth, and what its answer means (slice B-01-05): for the
// open page and for what the device kept.
import type { ShellClient } from '../../client.ts';
import { clinicalResult } from '../data.ts';
import type { TeethAnswer, TeethSaverOptions } from './teeth-saver.ts';

export const teethSender =
  (api: ShellClient['api'], id: string): TeethSaverOptions['send'] =>
  async (body): Promise<TeethAnswer> => {
    const result = await clinicalResult(() =>
      api.POST('/clinical/visits/{id}/teeth', { params: { path: { id } }, body }),
    );
    if (result.kind === 'ok') return { kind: 'answered', result: result.value };
    // Not a word about the teeth: too many requests, or a session the shell renews or ends.
    if (result.kind === 'noAnswer' || result.status === 429 || result.status === 401)
      return { kind: 'none' };
    return { kind: 'refused', code: result.code };
  };
