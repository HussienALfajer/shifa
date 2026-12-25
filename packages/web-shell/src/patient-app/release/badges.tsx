// What the patient sees of one paper, file or summary, in a badge (slice A-11b-06; `A11bRelease`,
// `A11bIssue`): shown, waiting for an account, or not; and whether they opened it.
import { Badge, type BadgeTone, type IconName } from '@shifa/ui';
import { useClinicAppText } from '../text.ts';
import type { Release } from './data.ts';

const LOOK = {
  shown: ['releaseShown', 'success', 'eye'],
  waiting_account: ['releaseWaiting', 'neutral', 'clock'],
  hidden: ['releaseHidden', 'neutral', 'eye-slash'],
  withdrawn: ['releaseWithdrawn', 'neutral', 'eye-slash'],
} as const satisfies Record<Release['state'], readonly [string, BadgeTone, IconName]>;

export const isShown = ({ state }: Release): boolean =>
  state === 'shown' || state === 'waiting_account';

export function ReleaseBadge({ release }: { release: Release }) {
  const text = useClinicAppText();
  const [word, tone, icon] = LOOK[release.state];
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Badge tone={tone} icon={icon}>
        {text(word)}
      </Badge>
      {release.state === 'shown' && release.openedAt !== null && (
        <Badge tone="info" icon="check">
          {text('releaseOpened')}
        </Badge>
      )}
      {release.state === 'shown' &&
        release.openedAt === null &&
        release.earlierOpenedAt !== null && (
          <Badge tone="warning" icon="clock">
            {text('releaseNotOpened')}
          </Badge>
        )}
    </span>
  );
}
