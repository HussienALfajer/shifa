// The files chosen in «إرفاق ملف» or for an expense, before they are sent (slice A-07-14; drawing
// `A07Attach`, states `chosen`, `tooLarge`, `heic`): each checked and, for a picture, made ready in
// this browser. Nothing leaves the page here. Their small pictures are object URLs, given back when
// the form closes.
import { useCallback, useEffect, useRef, useState } from 'react';
import { MAX_BYTES, type Mime, pictureText, sentName, sizeText, typeOf } from './formats.ts';
import { pdfPages } from './pdf-pages.ts';
import { preparePicture } from './picture.ts';

export type ChosenState =
  | 'preparing'
  | 'ready'
  | 'tooLarge'
  | 'heic'
  | 'wrongType'
  /** Named a picture, but this browser cannot read it. */
  | 'damaged';

export interface Chosen {
  id: string;
  file: File;
  state: ChosenState;
  picture: boolean;
  /** As chosen («4032×3024 · 6.1 MB»). */
  size: string;
  /** What it became, when it was made smaller, turned or converted. */
  resized: string | undefined;
  pages: number | null;
  turns: number;
  thumbnail: string | undefined;
  /** What is sent. */
  blob: Blob;
  mime: Mime;
  name: string;
}

const first = (file: File): Chosen => ({
  id: crypto.randomUUID(),
  file,
  state: 'preparing',
  picture: false,
  size: sizeText(file.size),
  resized: undefined,
  pages: null,
  turns: 0,
  thumbnail: undefined,
  blob: file,
  mime: 'application/pdf',
  name: file.name,
});

async function madeReady(chosen: Chosen): Promise<Chosen> {
  const { file, turns } = chosen;
  const type = await typeOf(file);
  if (type === null) return { ...chosen, state: 'wrongType' };
  if (type === 'application/pdf') {
    const size = `PDF · ${sizeText(file.size)}`;
    if (file.size > MAX_BYTES) return { ...chosen, state: 'tooLarge', size };
    const pages = pdfPages(new Uint8Array(await file.arrayBuffer()));
    // With its pages the row says «PDF» itself.
    return { ...chosen, state: 'ready', pages, size: pages === null ? size : chosen.size };
  }
  const known = type === 'heic' ? null : type;
  try {
    const { blob, mime, size, original, changed } = await preparePicture(file, known, turns);
    if (blob.size > MAX_BYTES) return { ...chosen, state: 'tooLarge', picture: true };
    return {
      ...chosen,
      state: 'ready',
      picture: true,
      blob,
      mime,
      name: sentName(file.name, mime, changed),
      size: pictureText(original.width, original.height, file.size),
      resized: changed ? pictureText(size.width, size.height, blob.size) : undefined,
      thumbnail: URL.createObjectURL(blob),
    };
  } catch {
    return known === null
      ? { ...chosen, state: 'heic', size: `HEIC · ${sizeText(file.size)}` }
      : { ...chosen, state: 'damaged' };
  }
}

export interface ChosenFiles {
  files: readonly Chosen[];
  /** Adds up to `max` in all; false when some were left out. */
  add: (added: readonly File[]) => boolean;
  remove: (id: string) => void;
  /** A quarter turn clockwise. */
  rotate: (id: string) => void;
  clear: () => void;
}

const free = (chosen: Chosen | undefined) => {
  if (chosen?.thumbnail !== undefined) URL.revokeObjectURL(chosen.thumbnail);
};

export function useChosen(max: number): ChosenFiles {
  const [files, setFiles] = useState<readonly Chosen[]>([]);
  const kept = useRef<readonly Chosen[]>([]);
  const gone = useRef(false);
  const put = useCallback((next: readonly Chosen[]) => {
    kept.current = next;
    setFiles(next);
  }, []);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      for (const chosen of kept.current) free(chosen);
    };
  }, []);

  const prepare = useCallback(
    async (chosen: Chosen) => {
      // A file the device cannot read any more (a cloud pick, a drive pulled out) stops itself alone.
      const ready = await madeReady(chosen).catch((): Chosen => ({ ...chosen, state: 'damaged' }));
      const now = kept.current.find((c) => c.id === chosen.id);
      // Removed, or turned again, meanwhile.
      if (gone.current || now?.turns !== chosen.turns) {
        free(ready);
        return;
      }
      if (now.thumbnail !== ready.thumbnail) free(now);
      put(kept.current.map((c) => (c.id === chosen.id ? ready : c)));
    },
    [put],
  );

  const add = useCallback(
    (added: readonly File[]) => {
      const taken = added.slice(0, Math.max(0, max - kept.current.length)).map(first);
      put([...kept.current, ...taken]);
      // One after another: ten photographs open at once would not fit a phone's memory.
      void taken.reduce((before, one) => before.then(() => prepare(one)), Promise.resolve());
      return taken.length === added.length;
    },
    [max, prepare, put],
  );
  const remove = useCallback(
    (id: string) => {
      free(kept.current.find((c) => c.id === id));
      put(kept.current.filter((c) => c.id !== id));
    },
    [put],
  );
  const rotate = useCallback(
    (id: string) => {
      const found = kept.current.find((c) => c.id === id);
      if (!found) return;
      // Not sent before it is turned.
      const turned: Chosen = { ...found, state: 'preparing', turns: (found.turns + 1) % 4 };
      put(kept.current.map((c) => (c.id === id ? turned : c)));
      void prepare(turned);
    },
    [prepare, put],
  );
  const clear = useCallback(() => {
    for (const chosen of kept.current) free(chosen);
    put([]);
  }, [put]);
  return { files, add, remove, rotate, clear };
}
