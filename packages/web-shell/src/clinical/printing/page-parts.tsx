// What the pages of printing share (slice A-08-08): the path and the title, and the card that stands
// where the page would be while it loads, when it failed and when it is another's.
import { Button, Card, EmptyState, SkeletonGroup, SkeletonText } from '@shifa/ui';
import type { ReactNode } from 'react';
import { Crumbs } from '../crumbs.tsx';
import { usePrintingText } from './text.ts';

export function PageHead({ from, title, text }: { from: ReactNode; title: string; text: string }) {
  return (
    <>
      <Crumbs items={[from, title]} />
      <div className="flex flex-col gap-1">
        <h1 className="m-0 text-heading-md leading-heading font-semibold">{title}</h1>
        <p className="m-0 text-data leading-body text-text-muted">{text}</p>
      </div>
    </>
  );
}

const Room = ({ children }: { children: ReactNode }) => (
  <Card className="p-(--shifa-card-padding)">{children}</Card>
);

export const PageDenied = ({ title, text }: { title: string; text: string }) => (
  <Room>
    <EmptyState icon="eye-slash" headingLevel={2} title={title} description={text} />
  </Room>
);

export function PageFailed({ title, retry }: { title: string; retry: () => void }) {
  const text = usePrintingText();
  return (
    <Room>
      <EmptyState
        icon="warning"
        headingLevel={2}
        title={title}
        description={text('failedText')}
        actions={
          <Button variant="primary" onClick={retry}>
            {text('retry')}
          </Button>
        }
      />
    </Room>
  );
}

export function PageLoading() {
  const text = usePrintingText();
  return (
    <Room>
      <SkeletonGroup label={text('loading')}>
        <SkeletonText lines={8} />
      </SkeletonGroup>
    </Room>
  );
}
