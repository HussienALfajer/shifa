// What a screen or the reception's window may play now (spec A-10 criteria 9–11, 35): the same for
// every clinic, so its readers check who asks and this names what it holds.
import { createHash } from 'node:crypto';
import type { PlayList } from '@shifa/contracts';
import { playableClips, type ShifaDb } from '@shifa/db';
import { ApiError } from '../../platform/errors.ts';

export interface NamedPlayList {
  list: PlayList;
  /** Of the whole list, not of the version: a clip stopped in it changes the name too. */
  etag: string;
}

/** 409 `no_pack` while nothing is published. */
export async function playList(db: ShifaDb): Promise<NamedPlayList> {
  const found = await playableClips(db);
  if (!found) throw new ApiError(409, 'no_pack');
  const list = {
    packVersion: found.version,
    clips: Object.fromEntries(found.clips.map(({ key, sha256, ms }) => [key, { sha256, ms }])),
  };
  const etag = createHash('sha256').update(JSON.stringify(list)).digest('base64url').slice(0, 22);
  return { list, etag };
}
