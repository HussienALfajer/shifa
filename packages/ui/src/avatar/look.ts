// An avatar's initials, colour and size, apart from its image loading (slice 0.4-07; split off in
// A-11a-03): no React here, so a page rendered on the server draws the same avatar (portrait.tsx).
export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export const SIZE: Record<AvatarSize, string> = {
  xs: 'size-(--shifa-size-avatar-xs) text-100',
  sm: 'size-(--shifa-size-avatar-sm) text-200',
  md: 'size-(--shifa-size-avatar-md) text-250',
  lg: 'size-(--shifa-size-avatar-lg) text-400',
  xl: 'size-(--shifa-size-avatar-xl) text-600',
};

const HUES = ['green', 'gold', 'blue', 'violet', 'cyan', 'sand'] as const;
type Hue = (typeof HUES)[number];

export const HUE: Record<Hue, string> = {
  green: 'bg-avatar-green-bg text-avatar-green-fg',
  gold: 'bg-avatar-gold-bg text-avatar-gold-fg',
  blue: 'bg-avatar-blue-bg text-avatar-blue-fg',
  violet: 'bg-avatar-violet-bg text-avatar-violet-fg',
  cyan: 'bg-avatar-cyan-bg text-avatar-cyan-fg',
  sand: 'bg-avatar-sand-bg text-avatar-sand-fg',
};

/** The round box both avatars share. */
export const BOX =
  'relative inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full font-ui leading-none font-semibold';

/** Titles that come before a name and are not part of it. */
const TITLES = new Set(['د.', 'د', 'أ.', 'م.', 'Dr.', 'Dr']);
export const LATIN = /^[A-Za-z]/;

/** The words of a name, without titles, «ال» taken off the front of each Arabic word. */
function nameWords(name: string): string[] {
  return name
    .split(/\s+/)
    .filter((word) => word !== '' && !TITLES.has(word))
    .map((word) => (word.startsWith('ال') && word.length > 2 ? word.slice(2) : word));
}

/**
 * The initials an avatar shows for `name`: the first letters of the first and last names
 * («س خ»), a space between Arabic letters so each stands alone, two capitals for a Latin name
 * («RS»), one letter for a single name. «ال» and titles such as «د.» are skipped.
 */
export function avatarInitials(name: string): string {
  const words = nameWords(name);
  const first = words[0];
  if (first === undefined) return '';
  const last = words.length > 1 ? words[words.length - 1] : undefined;
  const letters = [first, last].filter((w): w is string => w !== undefined).map((w) => w.charAt(0));
  return LATIN.test(first) ? letters.join('').toUpperCase() : letters.join(' ');
}

/** A stable hue for `name` (FNV-1a over its characters). */
export function hueOf(name: string): Hue {
  let hash = 0x811c9dc5;
  for (const ch of name.trim()) {
    hash ^= ch.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return HUES[hash % HUES.length] ?? 'green';
}
