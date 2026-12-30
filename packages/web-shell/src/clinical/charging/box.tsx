// A card of the plan's money pages, with its title and what stands at the end of it (slice B-02-08).
import { Button, Card, CardBody, CardHeader, cn } from '@shifa/ui';
import { type ReactNode, type RefObject, useEffect, useRef } from 'react';

/** What took the place of the page that was pressed: the focus, and what is seen, go to its top. */
export function useArrival<T extends HTMLElement>(): RefObject<T | null> {
  const top = useRef<T>(null);
  useEffect(() => {
    top.current?.focus();
  }, []);
  return top;
}

export function Box({
  title,
  end,
  level = 4,
  children,
  'data-testid': testId,
}: {
  title: string;
  end?: ReactNode;
  /** Under the title of its page; `3` under the plan's own. */
  level?: 3 | 4;
  children: ReactNode;
  'data-testid'?: string;
}) {
  return (
    <Card>
      <section data-testid={testId} className="contents">
        <CardHeader title={title} headingLevel={level} actions={end} />
        <CardBody className="gap-3">{children}</CardBody>
      </section>
    </Card>
  );
}

/** A page of its own in the place of the plan: the way back, then what it is. */
export function PageOf({
  title,
  about,
  back,
  onBack,
  busy = false,
  children,
  'data-testid': testId,
}: {
  title: string;
  about?: string;
  back: string;
  onBack: () => void;
  busy?: boolean;
  children: ReactNode;
  'data-testid'?: string;
}) {
  const top = useArrival<HTMLHeadingElement>();
  return (
    <div data-testid={testId} className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-col items-start gap-1">
        <Button variant="ghost" size="sm" startIcon="arrow-back" disabled={busy} onClick={onBack}>
          {back}
        </Button>
        <h3
          ref={top}
          tabIndex={-1}
          className="m-0 scroll-mt-24 outline-none text-heading-md leading-heading font-semibold"
        >
          {title}
        </h3>
        {about !== undefined && (
          <p className="m-0 text-caption leading-body text-text-muted">{about}</p>
        )}
      </div>
      {children}
    </div>
  );
}

/** What is decided beside what comes of it; on a phone one under the other. */
export function Halves({
  main,
  side,
  sideFirst = false,
}: {
  main: ReactNode;
  side: ReactNode;
  /** On a phone what is beside it comes before it. */
  sideFirst?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-4 lg:flex-row lg:items-start">
      <div className="flex min-w-0 flex-1 flex-col gap-4">{main}</div>
      <div
        className={cn(
          'flex min-w-0 flex-col gap-4 lg:w-(--shifa-width-90) lg:shrink-0',
          sideFirst && 'max-lg:order-first',
        )}
      >
        {side}
      </div>
    </div>
  );
}
