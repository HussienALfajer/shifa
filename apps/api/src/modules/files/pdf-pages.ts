// The pages of a PDF where the file states them plainly (spec A-07 criterion 23), without parsing it:
// the file comes from anyone, so every step is bounded. Null whenever there is any doubt (a page
// tree kept compressed, two roots that disagree): the screen then shows no count, never a wrong one.

const MAX_PAGES = 10_000;
/** Page tree nodes looked at; a file with more of them states nothing here. */
const MAX_NODES = 500;
/** How far around a node its own dictionary is looked for. */
const REACH = 16 * 1024;

/**
 * The innermost dictionary around `at`, without the dictionaries inside it; null when it does not
 * begin and end within reach.
 */
function dictionaryAround(text: string, at: number): string | null {
  const from = Math.max(0, at - REACH);
  const window = text.slice(from, at + REACH);
  const here = at - from;
  const opened: number[] = [];
  const inner: { start: number; end: number }[] = [];
  // A hexadecimal string is passed over whole, so its brackets are not taken for a dictionary's.
  for (const { 0: token, index } of window.matchAll(/<<|>>|<[0-9A-Fa-f\s]{0,200}>/g)) {
    if (token === '<<') {
      opened.push(index);
    } else if (token === '>>') {
      const start = opened.pop();
      if (start === undefined || index < here) continue;
      if (start > here) {
        inner.push({ start, end: index + 2 });
        continue;
      }
      return withoutInner(window, start + 2, index, inner);
    }
  }
  return null;
}

function withoutInner(
  window: string,
  start: number,
  end: number,
  inner: readonly { start: number; end: number }[],
): string {
  let own = '';
  let at = start;
  for (const part of inner) {
    if (part.start >= at) own += window.slice(at, part.start);
    at = Math.max(at, part.end);
  }
  return own + window.slice(at, end);
}

/** The count of the page tree's root (the node without a parent). */
function rootCount(text: string): number | null {
  let nodes = 0;
  let count: number | null = null;
  for (const { index } of text.matchAll(/\/Type\s{0,8}\/Pages\b/g)) {
    nodes += 1;
    if (nodes > MAX_NODES) return null;
    const own = dictionaryAround(text, index);
    if (own === null) return null;
    if (/\/Parent\b/.test(own)) continue;
    const stated = Number(/\/Count\s{1,8}(\d{1,6})\b/.exec(own)?.[1] ?? 0);
    if (count !== null && count !== stated) return null;
    count = stated;
  }
  return count;
}

export function pdfPages(bytes: Buffer): number | null {
  const text = bytes.toString('latin1');
  // A linearised file states its pages and its own length first; one changed since has another.
  const first = /\/Linearized\b[^<>]{0,300}/.exec(text.slice(0, 2048))?.[0];
  const whole = Number(/\/L\s{1,8}(\d{1,10})\b/.exec(first ?? '')?.[1]) === bytes.length;
  const linearised = whole ? /\/N\s{1,8}(\d{1,6})\b/.exec(first ?? '')?.[1] : undefined;
  const pages = linearised === undefined ? rootCount(text) : Number(linearised);
  return pages !== null && pages >= 1 && pages <= MAX_PAGES ? pages : null;
}
