// Avatar and avatar group (slice 0.4-07), as the owner approved the sheet on 2026-11-22 ("Shifa
// Components (proposals)", page "Data display and table · 0.4-07", OD-64). Image loading and the
// fallback come from UI SDK's Avatar; the initials, the colour and the names are ours. Sizes 24,
// 32, 40, 56 and 80 px from the avatar size tokens; six hues of the avatar palette, never red,
// chosen by a stable hash of the name, with no meaning.
import {
  Avatar as BaseAvatar,
  AvatarFallback as BaseAvatarFallback,
  AvatarImage as BaseAvatarImage,
} from '@ui-sdk/react/avatar';
import { useEffect, useState } from 'react';
import { cn } from '../lib/cn.ts';
import { type AvatarSize, avatarInitials, BOX, HUE, hueOf, LATIN, SIZE } from './look.ts';

export { type AvatarSize, avatarInitials } from './look.ts';

/**
 * The `src` that has finished loading, or null: the picture enters the page only once it loaded,
 * so a slow or broken one never shows as a broken image (the initials stand meanwhile).
 */
function useLoaded(src: string | undefined): string | null {
  const [loaded, setLoaded] = useState<string | null>(null);
  useEffect(() => {
    if (src === undefined) return undefined;
    let live = true;
    const probe = new Image();
    probe.onload = () => {
      if (live) setLoaded(src);
    };
    probe.onerror = () => {
      if (live) setLoaded(null);
    };
    probe.src = src;
    return () => {
      live = false;
    };
  }, [src]);
  return loaded;
}

export interface AvatarProps {
  /** The person's full name: the accessible name, the initials and the colour come from it. */
  name: string;
  /** The picture; while it loads, or when it fails, the initials show. */
  src?: string | undefined;
  /** xs 24, sm 32, md 40 (default), lg 56, xl 80 px. */
  size?: AvatarSize;
  className?: string;
}

export function Avatar({ name, src, size = 'md', className }: AvatarProps) {
  const hue = hueOf(name);
  const initials = avatarInitials(name);
  const latin = LATIN.test(initials);
  const loaded = useLoaded(src);
  return (
    <BaseAvatar
      role="img"
      aria-label={name}
      data-hue={hue}
      className={cn(BOX, SIZE[size], HUE[hue], className)}
    >
      {src !== undefined && loaded === src && (
        <BaseAvatarImage src={src} alt="" className="size-full object-cover" />
      )}
      {/* One line always: the space between two Arabic letters is not a place to break. */}
      <BaseAvatarFallback aria-hidden="true" className="whitespace-nowrap">
        {latin ? <bdi>{initials}</bdi> : initials}
      </BaseAvatarFallback>
    </BaseAvatar>
  );
}

export interface AvatarGroupPerson {
  id: string;
  name: string;
  src?: string | undefined;
}

export interface AvatarGroupProps {
  /** What the group is: «الأطباء المناوبون». */
  label: string;
  people: readonly AvatarGroupPerson[];
  /** How many avatars show before the count of the rest. */
  max?: number;
  size?: AvatarSize;
  /** How the rest is read: «و3 آخرون» by default. */
  moreLabel?: (count: number) => string;
}

const moreDefault = (count: number) => `و${String(count)} آخرون`;

/** A row of avatars that overlap toward the logical end, with the count of the rest. */
export function AvatarGroup({
  label,
  people,
  max = 3,
  size = 'sm',
  moreLabel = moreDefault,
}: AvatarGroupProps) {
  const shown = people.slice(0, max);
  const rest = people.length - shown.length;
  const ring = 'ring-2 ring-bg-surface';
  return (
    <div role="group" aria-label={label} className="inline-flex items-center">
      {shown.map((person, i) => (
        <Avatar
          key={person.id}
          name={person.name}
          src={person.src}
          size={size}
          className={cn(ring, i > 0 && '-ms-2')}
        />
      ))}
      {rest > 0 && (
        <span
          role="img"
          aria-label={moreLabel(rest)}
          className={cn(
            'relative -ms-2 inline-flex shrink-0 items-center justify-center rounded-full border border-border-default',
            'bg-bg-surface-raised font-ui leading-none font-semibold text-text-default tabular-nums',
            SIZE[size],
            ring,
          )}
        >
          <span aria-hidden="true">{`+${String(rest)}`}</span>
        </span>
      )}
    </div>
  );
}
