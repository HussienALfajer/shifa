// «اطبع العرض» (slice B-02-03; spec B-02a criterion 15; design/screens/dental-plans/paper): the paper the
// offer was issued on, as it is kept in «المستندات», and printed as every document is. That it cannot be
// shown here does not keep it from being printed.
import { Button, Callout, SegmentedControl, useToast } from '@shifa/ui';
import { useState } from 'react';
import { fullDate } from '../../appointments/time.ts';
import { useDocument } from '../documents/data.ts';
import { PaperPreview, type Printable } from '../documents/paper.tsx';
import { numberWords, useDocumentText } from '../documents/text.ts';
import { usePrintDocument } from '../documents/use-print.ts';
import { Ask, Line } from './ask.tsx';
import type { Plan } from './draft.ts';
import type { PlansText } from './words.ts';

export function PaperDialog({
  offer,
  tenantId,
  text,
  online,
  onClose,
}: {
  offer: NonNullable<Plan['offer']>;
  tenantId: string;
  text: PlansText;
  online: boolean;
  onClose: () => void;
}) {
  const words = useDocumentText('dental_offer');
  const toast = useToast();
  const { data, isError, isFetching, refetch } = useDocument(tenantId, offer.documentId);
  const { busy, problem, print } = usePrintDocument();
  const [isGrey, setGrey] = useState(false);
  const [printed, setPrinted] = useState<Printable | null>(null);
  const paper =
    printed ?? (data === undefined ? undefined : { page: data.page, images: data.images });
  return (
    <Ask
      title={text('paperTitle')}
      about={text('paperText')}
      wide
      ok={text(printed === null ? 'printNow' : 'printAgain')}
      off={!online}
      busy={busy}
      icon="printer"
      onOk={() =>
        void print(offer.documentId, ({ page, images }) => {
          setPrinted({ page, images });
          toast.show({
            type: 'success',
            title: text('printed', { number: numberWords(offer.number) }),
          });
        })
      }
      no={text('close')}
      onClose={onClose}
      text={text}
    >
      <SegmentedControl
        aria-label={text('printColour')}
        items={[
          { value: 'colour', label: text('printInColour') },
          { value: 'grey', label: text('printInGrey') },
        ]}
        value={isGrey ? 'grey' : 'colour'}
        onValueChange={(next) => {
          setGrey(next === 'grey');
        }}
      />
      <Line icon="info">{text('paperIssued')}</Line>
      {problem !== null && (
        <Callout tone="danger" title={words('printFailedTitle')}>
          {words(problem)}
        </Callout>
      )}
      {isError && printed === null && !isFetching ? (
        <Callout
          tone="danger"
          title={text('paperFailed')}
          action={
            <Button size="sm" onClick={() => void refetch()}>
              {text('retry')}
            </Button>
          }
        >
          {text('paperFailedText')}
        </Callout>
      ) : (
        <PaperPreview
          paper={paper}
          loading={isFetching}
          blackWhite={isGrey}
          label={text('paperLabel')}
          caption={text('validUntil', { date: fullDate(offer.validUntil) })}
        />
      )}
    </Ask>
  );
}
