// «طباعة مخطط الأسنان» (slice B-01-07; spec B-01b criterion 6; design/screens/dental-chart/print): the very
// page that comes out, in colour or as a grey printer gives it, issued with a number and printed; a
// mouth that changed meanwhile is prepared and looked at again. Printing it again is of the issued
// paper, which is kept as it was.
import type { Schemas } from '@shifa/api-client-ts';
import {
  Button,
  Callout,
  Dialog,
  DialogActions,
  DialogContent,
  SegmentedControl,
  useToast,
} from '@shifa/ui';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { fullDate } from '../../appointments/time.ts';
import { useWrite } from '../../patient-app/use-write.ts';
import { useShell } from '../../providers.tsx';
import { type ClinicalResult, clinicalKey, clinicalResult } from '../data.ts';
import { PaperPreview, type Printable } from '../documents/paper.tsx';
import { numberWords, useDocumentText } from '../documents/text.ts';
import { usePrintDocument } from '../documents/use-print.ts';
import type { DentalText } from './text.ts';

type Signing = Schemas['SigningChoice'];
type Issued = Schemas['IssuedDocument'];

/** What the server prepared, or why it did not: a choice between two merged records comes first. */
type Prepared = Schemas['TeethPreview'] | 'unsettled';

function usePreview(tenantId: string, patientId: string, day: string, branchId: string) {
  const { shell } = useShell();
  return useQuery({
    queryKey: [...clinicalKey(tenantId), 'teeth-paper', patientId, day, branchId],
    queryFn: async (): Promise<Prepared> => {
      const result = await clinicalResult(() =>
        shell.api.POST('/clinical/patients/{id}/teeth/preview', {
          params: { path: { id: patientId } },
          body: { day, branchId },
        }),
      );
      if (result.kind === 'ok') return result.value;
      if (result.kind === 'refused' && result.code === 'teeth_unsettled') return 'unsettled';
      throw new Error('POST /clinical/patients/:id/teeth/preview failed');
    },
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

type Problem = 'lost' | 'stale' | 'noImage' | 'busy' | 'unsettled' | 'archived' | 'other';
function problemOf(result: Exclude<ClinicalResult<unknown>, { kind: 'ok' }>): Problem {
  if (result.kind === 'noAnswer') return 'lost';
  if (result.status === 429) return 'busy';
  if (result.reasons.includes('no_signature_image')) return 'noImage';
  if (result.code === 'stale') return 'stale';
  if (result.code === 'teeth_unsettled') return 'unsettled';
  return result.code === 'patient_archived' ? 'archived' : 'other';
}

export function PrintDialog({
  tenantId,
  patientId,
  branchId,
  day,
  isReady,
  text,
  onClose,
}: {
  tenantId: string;
  patientId: string;
  branchId: string;
  /** The day that is looked at; today's else. */
  day: string;
  /** The network is there, and everything recorded reached the server. */
  isReady: boolean;
  text: DentalText;
  onClose: () => void;
}) {
  const words = useDocumentText('dental_chart');
  const { shell } = useShell();
  const toast = useToast();
  const { data, isError, isFetching, refetch } = usePreview(tenantId, patientId, day, branchId);
  const { busy, send } = useWrite();
  const printing = usePrintDocument();
  const [isGrey, setGrey] = useState(false);
  const [chosen, setChosen] = useState<Signing | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [issued, setIssued] = useState<Issued | null>(null);
  const [printed, setPrinted] = useState<Printable | null>(null);
  const ready = data === undefined || data === 'unsettled' ? null : data;
  const offer = ready?.signing;
  const signing: Signing =
    chosen ?? (offer?.default === 'image' && offer.imageAvailable ? 'image' : 'hand');
  const paper = useMemo<Printable | undefined>(() => {
    if (printed !== null) return printed;
    if (ready === null) return undefined;
    return {
      page: { ...ready.page, signing, number: issued?.number ?? ready.page.number },
      images: ready.images,
    };
  }, [printed, ready, signing, issued]);

  const print = async (document: Issued) => {
    await printing.print(document.id, ({ page, images }) => {
      setPrinted({ page, images });
      toast.show({
        type: 'success',
        title: text('printDone', { number: numberWords(document.number) }),
      });
    });
  };
  const issue = async () => {
    if (ready === null) return;
    setProblem(null);
    const { versions } = ready;
    const result = await send('issue', [day, branchId, signing, versions], (commandId) =>
      shell.api.POST('/clinical/patients/{id}/teeth/issue', {
        params: { path: { id: patientId } },
        body: { branchId, commandId, day, signing, versions },
      }),
    );
    if (result.kind !== 'ok') {
      const why = problemOf(result);
      setProblem(why);
      if (why === 'stale') await refetch();
      return;
    }
    setIssued(result.value);
    await print(result.value);
  };

  const isLost = problem === 'lost';
  const isUnsettled = data === 'unsettled' || problem === 'unsettled';
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && busy === null) onClose();
      }}
    >
      <DialogContent
        title={
          issued === null
            ? text('printTitle')
            : text('printIssuedTitle', { number: numberWords(issued.number) })
        }
        description={text(issued === null ? 'printText' : 'printIssuedText')}
        closeLabel={text('close')}
        className="w-(--shifa-size-command)"
      >
        <div className="flex flex-wrap items-center gap-3">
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
          {issued === null && (
            <SegmentedControl
              aria-label={words('signing')}
              value={signing}
              disabled={busy !== null || isLost}
              items={[
                { value: 'hand', label: words('signHand') },
                {
                  value: 'image',
                  label: words('signImage'),
                  disabled: offer?.imageAvailable !== true,
                },
              ]}
              onValueChange={(next) => {
                setChosen(next === 'image' ? 'image' : 'hand');
              }}
            />
          )}
        </div>
        {isUnsettled && <Callout tone="warning">{text('printUnsettled')}</Callout>}
        {isLost && (
          <Callout tone="danger" title={words('lostTitle')} data-testid="issue-lost">
            {words('lostText')}
          </Callout>
        )}
        {problem === 'stale' && (
          <Callout tone="warning" data-testid="paper-stale">
            {text('printStale')}
          </Callout>
        )}
        {(problem === 'noImage' || problem === 'busy') && (
          <Callout tone="danger">
            {words(problem === 'noImage' ? 'refusedNoImage' : 'refusedBusy')}
          </Callout>
        )}
        {(problem === 'archived' || problem === 'other') && (
          <Callout tone="danger">
            {text(problem === 'archived' ? 'printArchived' : 'printRefused')}
          </Callout>
        )}
        {printing.problem !== null && (
          <Callout tone="danger" title={words('printFailedTitle')}>
            {words(printing.problem)}
          </Callout>
        )}
        {isError && !isFetching ? (
          <Callout
            tone="danger"
            title={text('printFailed')}
            action={
              <Button size="sm" onClick={() => void refetch()}>
                {text('retry')}
              </Button>
            }
          >
            {text('printFailedText')}
          </Callout>
        ) : (
          data !== 'unsettled' && (
            <PaperPreview
              paper={paper}
              loading={isFetching}
              blackWhite={isGrey}
              label={text('printPaper')}
              caption={issued === null ? words('previewCaption') : fullDate(day)}
            />
          )
        )}
        <DialogActions className="sticky -bottom-(--shifa-inset-surface) -mt-3 -mb-(--shifa-inset-surface) items-center bg-bg-surface pt-3 pb-(--shifa-inset-surface)">
          {!isReady && (
            <span className="min-w-0 flex-1 text-caption leading-body text-text-muted">
              {text('printOffline')}
            </span>
          )}
          <Button
            variant="primary"
            startIcon="printer"
            loading={busy !== null || printing.busy}
            disabled={!isReady || (issued === null && (ready === null || isFetching))}
            onClick={() => void (issued === null ? issue() : print(issued))}
          >
            {text(issued === null ? 'printIssue' : printed === null ? 'printNow' : 'printAgain')}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
