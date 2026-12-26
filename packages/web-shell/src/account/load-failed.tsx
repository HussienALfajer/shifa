// A read of My account or the clinic setting that failed (reviewer finding 3, A-01-10 checkpoint
// 2): the card says so and offers «إعادة المحاولة» instead of a skeleton that never ends. Reads
// are not retried by themselves (every request is activity to the server); the person retries.
import { Button, Callout } from '@shifa/ui';
import { useText } from '../text.ts';

export function LoadFailed({
  retry,
  title,
  children,
}: {
  retry: () => unknown;
  /** What could not be read, where only a part of the page did not come. */
  title?: string;
  /** What can be done meanwhile. */
  children?: string;
}) {
  const text = useText();
  return (
    <Callout
      data-testid="load-failed"
      tone="danger"
      icon="wifi-slash"
      title={title ?? text('loadFailedTitle')}
      action={
        <Button size="sm" variant="secondary" onClick={() => void retry()}>
          {text('retry')}
        </Button>
      }
    >
      {children ?? text('loadFailedText')}
    </Callout>
  );
}
