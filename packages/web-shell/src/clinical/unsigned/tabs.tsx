// «الدور الآن» and «بانتظار التوقيع · 3» over «دوري» and its list (slice A-07-12; `A07Unsigned`; spec A-07
// criterion 21): two pages, so two links. The count is of the drafts past the clinic's hours.
import { Badge, CountBadge, cn } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { useClinicalText } from '../text.ts';

const TAB = cn(
  'inline-flex min-h-(--shifa-size-control-md) items-center gap-2 border-b-2 border-transparent px-1 text-body font-medium text-text-muted no-underline',
  'hover:text-text-default focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-border-focus',
  'aria-[current=page]:border-border-focus aria-[current=page]:font-semibold aria-[current=page]:text-text-default',
);

export function MineTabs({
  current,
  unsigned,
  addenda,
}: {
  current: 'now' | 'unsigned';
  /** Null while not known. */
  unsigned: number | null;
  /** Addenda other doctors wrote on one's visits, not seen yet. */
  addenda: number | null;
}) {
  const text = useClinicalText();
  return (
    <nav
      aria-label={text('unsignedTabs')}
      data-testid="mine-tabs"
      className="flex flex-wrap gap-x-5 border-b border-border-default"
    >
      <Link
        to="/queue/mine"
        activeOptions={{ exact: true }}
        className={TAB}
        aria-current={current === 'now' ? 'page' : undefined}
      >
        {text('unsignedTabNow')}
      </Link>
      <Link
        to="/visits/unsigned"
        activeOptions={{ exact: true }}
        className={TAB}
        aria-current={current === 'unsigned' ? 'page' : undefined}
      >
        {text('unsigned')}
        {unsigned !== null && unsigned > 0 && (
          <CountBadge
            tone="danger"
            count={unsigned}
            label={text('unsignedTabCount', { count: unsigned })}
          />
        )}
        {addenda !== null && addenda > 0 && (
          <Badge tone="info" icon="pencil">
            {text('unsignedTabAddenda', { count: addenda })}
          </Badge>
        )}
      </Link>
    </nav>
  );
}
