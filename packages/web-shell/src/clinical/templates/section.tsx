// What every section of «قوالبي وباقاتي» shares (slice A-08-07; `A08Templates`): its card with the
// order of its rows, reading and failing on its own, and what an empty one says.

import type { TemplatesKey } from '@shifa/i18n';
import { Button, EmptyState, SegmentedControl, SkeletonGroup, SkeletonText } from '@shifa/ui';
import type { UseQueryResult } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { Panel } from '../panel.tsx';
import { drugWords } from '../prescription/model.ts';
import type { BundleParts, Order } from './model.ts';
import { useTemplateText } from './text.ts';

/** «Paracetamol 500 mg، شاي بالعسل». */
export const drugsOf = (
  lines: readonly Pick<BundleParts['lines'][number], 'drug' | 'freeText'>[],
) => lines.map((l) => (l.drug === null ? (l.freeText?.name ?? '') : drugWords(l.drug))).join('، ');

export interface SectionWords {
  title: TemplatesKey;
  text: TemplatesKey;
  emptyTitle: TemplatesKey;
  emptyText: TemplatesKey;
}

export function Section<T>({
  words,
  read,
  sortable = false,
  callouts,
  add,
  children,
}: {
  words: SectionWords;
  read: Pick<UseQueryResult<T[]>, 'data' | 'isError' | 'refetch'>;
  /** One's own list, most used first until asked by name. */
  sortable?: boolean;
  callouts?: ReactNode;
  /** The way to the first one. */
  add?: ReactNode;
  children: (items: T[], order: Order) => ReactNode;
}) {
  const text = useTemplateText();
  const [order, setOrder] = useState<Order>('used');
  const items = read.data;
  let body;
  if (items === undefined && read.isError)
    body = (
      <EmptyState
        icon="warning"
        title={text('failedTitle')}
        description={text('failedText')}
        actions={
          <Button variant="primary" onClick={() => void read.refetch()}>
            {text('retry')}
          </Button>
        }
      />
    );
  else if (items === undefined)
    body = (
      <SkeletonGroup label={text('loading')}>
        <SkeletonText lines={6} />
      </SkeletonGroup>
    );
  else if (items.length === 0)
    body = (
      <EmptyState
        art="jasmine"
        title={text(words.emptyTitle)}
        description={text(words.emptyText)}
        {...(add === undefined ? {} : { actions: add })}
      />
    );
  else body = children(items, order);
  return (
    <div className="flex flex-col gap-5">
      {callouts}
      <Panel
        data-testid="template-section"
        title={text(words.title)}
        caption={text(words.text)}
        action={
          sortable &&
          items !== undefined &&
          items.length > 1 && (
            <SegmentedControl
              aria-label={text('order')}
              value={order}
              onValueChange={(value) => {
                setOrder(value === 'name' ? 'name' : 'used');
              }}
              items={[
                { value: 'used', label: text('orderUsed') },
                { value: 'name', label: text('orderName') },
              ]}
            />
          )
        }
      >
        {body}
      </Panel>
    </div>
  );
}
