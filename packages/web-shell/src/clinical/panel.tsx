// A card of the clinical screens (slice A-07-11; `A07Visit`'s `.card`): a labelled region with its
// heading, a caption under it and an action at the end of the line.
import { Card } from '@shifa/ui';
import { type ReactNode, useId } from 'react';

export function Panel({
  title,
  titleHidden = false,
  caption,
  action,
  children,
  'data-testid': testId,
}: {
  title: string;
  /** For screen readers only: what the card holds says it itself. */
  titleHidden?: boolean;
  caption?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  'data-testid'?: string;
}) {
  const titleId = useId();
  return (
    <Card>
      <section
        aria-labelledby={titleId}
        data-testid={testId}
        className="flex min-w-0 flex-col gap-3 p-(--shifa-card-padding)"
      >
        {titleHidden ? (
          <h2 id={titleId} className="sr-only">
            {title}
          </h2>
        ) : (
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 flex-1 basis-(--shifa-width-37-5) flex-col gap-1">
              <h2 id={titleId} className="m-0 text-heading-sm leading-heading font-semibold">
                {title}
              </h2>
              {caption !== undefined && (
                <p className="m-0 text-caption leading-body text-text-muted">{caption}</p>
              )}
            </div>
            {action}
          </div>
        )}
        {children}
      </section>
    </Card>
  );
}

/** «لا تشخيص بعد…»: one line where a list would be. */
export function Nothing({ children }: { children: ReactNode }) {
  return <p className="m-0 text-data leading-body text-text-muted">{children}</p>;
}
