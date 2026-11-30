// Merge, step 1 (slice A-03-10; `A03Merge` states `pick`, `pickNone`, `notActive`): the other
// chart found as in «المرضى» (`POST /patients/search` with this chart left out and `forMerge`, the
// term in the body only), each row with «اختيار»; an archived one is muted and choosing it shows
// «لا يُدمج ملف مؤرشف أو مدموج» without a request.
import { Card, CardBody, Input, RecordList, type RecordListItem } from '@shifa/ui';
import { useState } from 'react';
import { useIsPhone } from '../../auth/media.ts';
import type { SearchResult } from '../data.ts';
import { resultColumns, resultItem } from '../search-rows.ts';
import { usePatientText } from '../text.ts';
import { useSearch } from '../use-search.ts';

export function MergePick({
  id,
  onPick,
  onRefused,
}: {
  id: string;
  /** An active chart was chosen. */
  onPick: (other: SearchResult) => void;
  /** An archived (or merged) chart was chosen: no request, the refusal is shown. */
  onRefused: (other: SearchResult) => void;
}) {
  const text = usePatientText();
  const phone = useIsPhone();
  const [term, setTerm] = useState('');
  const [chosen, setChosen] = useState<string | null>(null);
  const { state } = useSearch(term, false, id);
  const results = state.kind === 'done' ? state.answer.results : [];
  const items: RecordListItem[] = results.map((r) => {
    // A row with an action is not a link: «اختيار» chooses, it never opens the chart.
    return {
      ...resultItem(text, r, phone ? 'phone' : 'tablet'),
      href: undefined,
      current: chosen === r.id,
      action: {
        label: text('mergeChoose'),
        variant: r.state === 'active' ? 'primary' : 'secondary',
        onClick: () => {
          setChosen(r.id);
          if (r.state === 'active') onPick(r);
          else onRefused(r);
        },
      },
    };
  });

  return (
    <Card>
      <CardBody>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="m-0 text-heading-sm leading-heading font-semibold">
              {text('mergePickTitle')}
            </h2>
            <p className="m-0 text-data leading-body text-text-muted">{text('mergePickText')}</p>
          </div>
          <Input
            type="search"
            label={text('mergeSearch')}
            startIcon="magnifying-glass"
            dir="auto"
            value={term}
            maxLength={100}
            onValueChange={setTerm}
          />
          {term.trim() !== '' && (
            <RecordList
              aria-label={text('mergeList')}
              layout={phone ? 'stack' : 'table'}
              columns={resultColumns(text, true)}
              titleHeader={text('colPatient')}
              items={items}
              loading={state.kind === 'loading'}
              loadingLabel={text('searching')}
              empty={
                state.kind === 'error' || state.kind === 'rate'
                  ? {
                      title: text(state.kind === 'rate' ? 'rateTitle' : 'searchFailedTitle'),
                      description: text(state.kind === 'rate' ? 'rateText' : 'searchFailedText'),
                      icon: 'warning',
                    }
                  : state.kind === 'short'
                    ? { title: text('searchShort'), icon: 'magnifying-glass' }
                    : {
                        title: text('mergeNoneTitle', { term: term.trim() }),
                        description: text('mergeNoneText'),
                        icon: 'magnifying-glass',
                      }
              }
            />
          )}
        </div>
      </CardBody>
    </Card>
  );
}
