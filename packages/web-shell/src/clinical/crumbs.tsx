// The path to a clinical page («دوري › الزيارة › ريم أحمد العلي», `A07Visit` and `A07Phrases`;
// slice A-07-11): links to where the person came from, then the page itself. The arrows are only
// drawn; the list says the order.
import { Icon } from '@shifa/ui';
import { type ReactNode, useId } from 'react';
import { useClinicalText } from './text.ts';

export function Crumbs({ items }: { items: readonly ReactNode[] }) {
  const text = useClinicalText();
  const id = useId();
  return (
    <nav aria-label={text('crumbs')}>
      <ol className="m-0 flex list-none flex-wrap items-center gap-2 p-0 text-data leading-body text-text-muted">
        {items.map((item, index) => (
          // The path of one page never changes its order.
          <li key={`${id}${String(index)}`} className="inline-flex min-w-0 items-center gap-2">
            {index > 0 && <Icon name="caret-forward" />}
            <span
              className="min-w-0 break-words"
              {...(index === items.length - 1 ? { 'aria-current': 'page' } : {})}
            >
              {item}
            </span>
          </li>
        ))}
      </ol>
    </nav>
  );
}
