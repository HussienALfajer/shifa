// The proxy asks first whether there is a page (slice A-11a-03), because Next draws words into a 404
// only for an address no page answers: a `notFound()` inside a page is an empty document until its
// scripts run. The page then takes that same answer, so the API is asked once. Both run in this one
// process; an answer nobody took is dropped, and a page without one asks by itself.
export const HANDOVER = 'x-shifa-read';

interface Kept {
  path: string;
  answer: Promise<unknown>;
}

const KEEP_MS = 10_000;

const store = globalThis as unknown as { shifaReads?: Map<string, Kept> };
// The proxy and the pages are bundled apart: the process is what they share.
const kept = (store.shifaReads ??= new Map());

export function handOver(path: string, answer: Promise<unknown>): string {
  const id = crypto.randomUUID();
  kept.set(id, { path, answer });
  setTimeout(() => kept.delete(id), KEEP_MS).unref();
  return id;
}

/** The answer to exactly this read, once. */
export function takeOver(id: string | null, path: string): Promise<unknown> | undefined {
  const found = id === null ? undefined : kept.get(id);
  if (id === null || found?.path !== path) return undefined;
  kept.delete(id);
  return found.answer;
}
