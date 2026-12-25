// The chips between the pages of one subject (slice A-11a-03; `.chips` of `A11PublicPage`, `A11Verify`
// and `A11VerifyQueue`): links, the current one marked.
import { cn } from '@shifa/ui';
import { Link } from '@tanstack/react-router';

const CHIP = cn(
  'inline-flex min-h-(--shifa-size-control-sm) items-center rounded-pill border border-border-strong bg-bg-surface px-4 py-1',
  'text-data leading-heading text-text-default no-underline hover:bg-selection-subtle pointer-coarse:min-h-(--shifa-size-control-md)',
  'focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus',
  'aria-[current=page]:border-brand-primary aria-[current=page]:bg-selection-strong aria-[current=page]:font-semibold',
);

export interface ChipPage {
  to: string;
  /** Of the same page, which list it opens. */
  search?: Record<string, string>;
  label: string;
  current: boolean;
}

export function ChipNav({ label, pages }: { label: string; pages: readonly ChipPage[] }) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {pages.map((page) => (
        <Link
          key={`${page.to} ${JSON.stringify(page.search ?? {})}`}
          to={page.to}
          search={page.search ?? {}}
          className={CHIP}
          activeOptions={{ exact: true }}
          aria-current={page.current ? 'page' : undefined}
        >
          {page.label}
        </Link>
      ))}
    </nav>
  );
}
