// Portrait (slice A-11a-03): the Avatar of a page rendered on the server, which must show without
// scripts. The picture lies over the initials, so a slow or broken one leaves them standing. It is
// decorative: the person's name stands beside it.
import { cn } from '../lib/cn.ts';
import { type AvatarSize, avatarInitials, BOX, HUE, hueOf, LATIN, SIZE } from './look.ts';

export interface PortraitProps {
  /** The person's or the clinic's name: the initials and the colour come from it. */
  name: string;
  src?: string | undefined;
  size?: AvatarSize | undefined;
  className?: string | undefined;
}

export function Portrait({ name, src, size = 'lg', className }: PortraitProps) {
  const hue = hueOf(name);
  const initials = avatarInitials(name);
  return (
    <span
      aria-hidden="true"
      data-slot="portrait"
      data-hue={hue}
      className={cn(BOX, SIZE[size], HUE[hue], className)}
    >
      <span className="whitespace-nowrap">
        {LATIN.test(initials) ? <bdi>{initials}</bdi> : initials}
      </span>
      {src !== undefined && (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 size-full object-cover"
        />
      )}
    </span>
  );
}
