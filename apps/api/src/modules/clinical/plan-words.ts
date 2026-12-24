// Words a bundle puts after the plan's, and taking them out again (spec A-08 criteria 18, 46; slice
// A-08-05): added on a line of their own, and found again only while they stand there as they were.

/** What goes after `text` to say `advice` on a line of its own. */
export const addedTo = (text: string, advice: string): string =>
  text === '' || text.endsWith('\n') ? advice : `\n${advice}`;

/** Where `words` stand in `text` on lines of their own. */
function placesOf(text: string, words: string): number[] {
  const places: number[] = [];
  for (let at = text.indexOf(words); at !== -1; at = text.indexOf(words, at + 1)) {
    const end = at + words.length;
    const startsLine = at === 0 || text[at - 1] === '\n';
    if (startsLine && (end === text.length || text[end] === '\n')) places.push(at);
  }
  return places;
}

/** Whether `text` says `advice` already, on lines of its own. */
export const says = (text: string, advice: string): boolean => placesOf(text, advice).length > 0;

/**
 * `text` without what was `added`, or null when that is no longer there word for word on its own
 * lines, or is there twice: then nobody can tell which words are the bundle's. The break it was put
 * after goes with it, even when what stood before it is gone.
 */
export function without(text: string, added: string): string | null {
  const words = added.replace(/^\n/, '');
  const [at, twice] = placesOf(text, words);
  if (at === undefined || twice !== undefined) return null;
  const rest = text.slice(at + words.length);
  if (at === 0) return rest.replace(/^\n/, '');
  return text.slice(0, added === words ? at : at - 1) + rest;
}
