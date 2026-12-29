// Apart from `places.ts`: this is asked for on the page itself, which waits for nothing of three.js.
/** How `count` signs stand at a number: in a row beside it, one over the other where only one fits
 * there, or under it. */
export const crowdedOf = (count: number, beside: number) =>
  beside === 0 || count === 0 ? undefined : count <= beside ? 'row' : 'column';
