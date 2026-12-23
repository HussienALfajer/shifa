// One save of a visit's draft note, and what its answer means (slice A-07-11): for the open page and
// for what the device kept (A-07-16).
import type { ShellClient } from '../../client.ts';
import { clinicalResult } from '../data.ts';
import type { SaveAnswer, SaveBody } from './note-saver.ts';

export const noteSender =
  (api: ShellClient['api'], id: string) =>
  async (body: SaveBody): Promise<SaveAnswer> => {
    const result = await clinicalResult(() =>
      api.PUT('/clinical/visits/{id}/note', { params: { path: { id } }, body }),
    );
    if (result.kind === 'noAnswer') return { kind: 'none' };
    if (result.kind === 'ok') {
      const { sections, version, updatedAt } = result.value;
      return { kind: 'saved', sections, version, at: updatedAt };
    }
    if (result.code === 'stale_visit')
      return {
        kind: 'conflict',
        sections: result.error.savedSections ?? [],
        conflicts: result.error.conflicts ?? [],
      };
    if (result.reasons.includes('not_copied')) return { kind: 'not_copied' };
    // Not a word about the note: too many requests, or a session the shell renews or ends.
    if (result.status === 429 || result.status === 401) return { kind: 'none' };
    return { kind: 'refused', code: result.code };
  };
