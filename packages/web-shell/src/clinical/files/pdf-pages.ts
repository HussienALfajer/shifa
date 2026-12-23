// The pages of a chosen PDF, for its row before it is sent (slice A-07-14): only where the file says
// so plainly, as the server reads it (apps/api files/pdf-pages.ts), and simpler: one page tree root
// whose own few bytes hold the count. Null in any doubt: the row then shows no count.

const MAX_PAGES = 10_000;
const MAX_NODES = 500;
/** The count stands beside the node's type. */
const REACH = 300;

export function pdfPages(bytes: Uint8Array): number | null {
  // One character per byte, so places in the text are places in the file.
  const text = new TextDecoder('latin1').decode(bytes);
  let found: number | null = null;
  let nodes = 0;
  for (const { index } of text.matchAll(/\/Type\s{0,8}\/Pages\b/g)) {
    nodes += 1;
    if (nodes > MAX_NODES) return null;
    const start = Math.max(text.lastIndexOf('obj', index), index - REACH);
    const ends = text.indexOf('endobj', index);
    const own = text.slice(start, ends === -1 ? index + REACH : Math.min(ends, index + 16 * 1024));
    if (/\/Parent\b/.test(own)) continue;
    const count = Number(/\/Count\s{1,8}(\d{1,6})\b/.exec(own)?.[1] ?? 0);
    if (found !== null && found !== count) return null;
    found = count;
  }
  return found !== null && found >= 1 && found <= MAX_PAGES ? found : null;
}
