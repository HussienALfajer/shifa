// A part's bytes (slice A-12-06; spec A-12 criterion 37): asked for in small ranges, so a cut on a
// slow line loses one of them and the next press goes on from there. What came is kept in memory
// alone, for the person who asked and until the part is saved: encrypted bytes, whose password is
// not here. A link lives five minutes; a part takes longer, so another is asked for on the way.
import { refusalOf } from '../billing/errors.ts';
import type { ShellClient } from '../client.ts';
import type { ExportPart } from './data.ts';

type Api = ShellClient['api'];

/** One range: two minutes on a line of 140 kbit/s. */
export const SLICE_BYTES = 2_097_152;
const ZIP_PART = 'application/octet-stream';

export type PartEnd =
  | { kind: 'whole'; blob: Blob }
  | { kind: 'cut' | 'storage' | 'gone' | 'forbidden' | 'refused' | 'stopped' };

interface Kept {
  slices: Blob[];
  got: number;
}

const kept = { owner: '', parts: new Map<string, Kept>() };

function partsOf(owner: string): Map<string, Kept> {
  if (kept.owner !== owner) {
    kept.owner = owner;
    kept.parts.clear();
  }
  return kept.parts;
}

const keyOf = (id: string, n: number) => `${id}:${String(n)}`;

/** Of a part begun before, how much is here (0 to 1). */
export function keptShare(owner: string, id: string, { n, bytes }: ExportPart): number {
  return (partsOf(owner).get(keyOf(id, n))?.got ?? 0) / bytes;
}

/** Drops what is here of every export but `id`: parts deleted on the server are of no use. */
export function forgetOthers(owner: string, id: string | null): void {
  const parts = partsOf(owner);
  for (const key of parts.keys()) if (id === null || !key.startsWith(`${id}:`)) parts.delete(key);
}

type Linked = { token: string } | Exclude<PartEnd, { kind: 'whole' }>;

async function linkTo(api: Api, id: string, n: number, signal: AbortSignal): Promise<Linked> {
  const { data, error, response } = await api.POST('/clinic/exports/{id}/parts/{n}/link', {
    params: { path: { id, n } },
    signal,
  });
  if (data) return { token: data.url.split('/').at(-1) ?? '' };
  if ([404, 410].includes(response.status)) return { kind: 'gone' };
  const { code } = refusalOf(error, response.status);
  if (code === 'storage_unavailable' || code === 'service_unavailable') return { kind: 'storage' };
  // A right ended since: to read notes, or to export at all. The page knows what the archive holds.
  if (code === 'forbidden') return { kind: 'forbidden' };
  return { kind: response.status >= 500 ? 'cut' : 'refused' };
}

export interface PartAsk {
  /** Whose bytes they are: the person signed in. */
  owner: string;
  id: string;
  part: ExportPart;
  signal: AbortSignal;
  /** 0 to 1, after each range. */
  onShare: (share: number) => void;
}

/** The whole part, or why it stopped; what came of it stays for the next press. */
export async function readPart(
  api: Api,
  { owner, id, part, signal, onShare }: PartAsk,
): Promise<PartEnd> {
  const parts = partsOf(owner);
  const key = keyOf(id, part.n);
  const here = parts.get(key) ?? { slices: [], got: 0 };
  parts.set(key, here);
  let token: string | null = null;
  /** The last link was new and gave nothing: another would give nothing too. */
  let fresh = false;
  try {
    while (here.got < part.bytes) {
      if (token === null) {
        const linked = await linkTo(api, id, part.n, signal);
        if ('kind' in linked) return linked;
        ({ token } = linked);
        fresh = true;
      }
      const to = Math.min(part.bytes, here.got + SLICE_BYTES) - 1;
      const { data, response } = await api.GET('/clinic/exports/content/{token}', {
        params: { path: { token } },
        headers: { range: `bytes=${String(here.got)}-${String(to)}` },
        parseAs: 'blob',
        signal,
      });
      if (response.status === 404 && !fresh) {
        token = null;
        continue;
      }
      if (!data) {
        if (response.status === 503) return { kind: 'storage' };
        return { kind: response.status === 404 ? 'gone' : 'cut' };
      }
      const slice: Blob = data;
      // The whole part instead of its range: what is here is dropped for it.
      if (response.status === 200) {
        here.slices = [];
        here.got = 0;
      } else if (slice.size !== to - here.got + 1) return { kind: 'cut' };
      here.slices.push(slice);
      here.got += slice.size;
      fresh = false;
      onShare(here.got / part.bytes);
    }
  } catch {
    return { kind: signal.aborted ? 'stopped' : 'cut' };
  }
  parts.delete(key);
  if (here.got !== part.bytes) return { kind: 'cut' };
  return { kind: 'whole', blob: new Blob(here.slices, { type: ZIP_PART }) };
}
