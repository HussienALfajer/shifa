// «ورقة وصفة فارغة» (slice A-08-08; `A08Today` «blank»; spec A-08 criterion 27): the letterhead with a
// doctor's name and lines to write on, for a day without power or a line. No patient, no signature,
// no stamp. A sheet read before the line went still prints.
import { Button, Dialog, DialogActions, DialogContent, NumberInput, Select } from '@shifa/ui';
import { useMemo, useState } from 'react';
import { blankHtml, printHtml } from '../../print/document-page.ts';
import { HtmlPreview } from '../documents/paper.tsx';
import { useDocumentText } from '../documents/text.ts';
import { usePrintingText } from '../printing/text.ts';
import { useBlankSheet } from './data.ts';

const COPIES = { min: 1, max: 50, first: 5 } as const;

export interface Doctor {
  memberId: string;
  name: string;
}

export function BlankSheetDialog({
  tenantId,
  branchId,
  doctors,
  retryDoctors,
  onClose,
  onSent,
}: {
  /** Their names did not come: reads them again. */
  retryDoctors: (() => void) | null;
  tenantId: string;
  branchId: string;
  doctors: readonly Doctor[];
  onClose: () => void;
  onSent: (copies: number) => void;
}) {
  const text = usePrintingText();
  const words = useDocumentText();
  const [picked, setPicked] = useState<string | null>(null);
  const doctorId = picked ?? doctors[0]?.memberId ?? null;
  const [copies, setCopies] = useState<number | null>(COPIES.first);
  const [busy, setBusy] = useState(false);
  const [unopened, setUnopened] = useState(false);
  const sheet = useBlankSheet(tenantId, branchId, doctorId);
  const html = useMemo(() => (sheet.data ? blankHtml(sheet.data) : undefined), [sheet.data]);
  const wrong = copies === null || copies < COPIES.min || copies > COPIES.max;
  const print = async () => {
    if (!sheet.data || wrong) return;
    setBusy(true);
    setUnopened(false);
    try {
      await printHtml(blankHtml(sheet.data, copies));
      onSent(copies);
    } catch {
      setUnopened(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={text('blankTitle')}
        description={text('blankText')}
        closeLabel={text('close')}
      >
        {retryDoctors !== null ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-data">
            {text('blankDoctorsFailed')}
            <Button size="sm" variant="secondary" onClick={retryDoctors}>
              {text('retry')}
            </Button>
          </div>
        ) : doctors.length === 0 ? (
          <p role="status" className="m-0 text-body leading-body">
            {text('blankNoDoctors')}
          </p>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label={text('blankDoctor')}
                items={doctors.map((d) => ({ value: d.memberId, label: d.name }))}
                value={doctorId ?? ''}
                onValueChange={(value) => {
                  setPicked(value);
                }}
              />
              <NumberInput
                label={text('blankCopies')}
                value={copies}
                min={COPIES.min}
                max={COPIES.max}
                steppers
                incrementLabel={text('blankMore')}
                decrementLabel={text('blankLess')}
                error={wrong ? text('blankCopiesRange', COPIES) : undefined}
                onValueChange={setCopies}
              />
            </div>
            <HtmlPreview
              html={html}
              size={sheet.data?.layout.paper}
              label={text('blankPreview')}
              caption=""
              loading={sheet.isPending}
              failed={sheet.isError && !sheet.data}
            />
            {sheet.isError && !sheet.data && (
              <div role="alert" className="flex flex-wrap items-center gap-3 text-data">
                {text('blankFailed')}
                <Button size="sm" variant="secondary" onClick={() => void sheet.refetch()}>
                  {text('retry')}
                </Button>
              </div>
            )}
            {unopened && (
              <p role="alert" className="m-0 text-data leading-body text-status-danger-fg">
                {words('printUnopenedText')}
              </p>
            )}
            <p className="m-0 text-caption leading-body text-text-muted">{text('blankEarly')}</p>
          </>
        )}
        {/* Always in sight: the paper is taller than a small screen. */}
        <DialogActions className="sticky -bottom-(--shifa-inset-surface) -mx-(--shifa-inset-surface) -mb-(--shifa-inset-surface) border-t border-border-default bg-bg-surface px-(--shifa-inset-surface) py-4">
          <Button variant="ghost" onClick={onClose}>
            {text('back')}
          </Button>
          {doctors.length > 0 && (
            <Button
              variant="primary"
              startIcon="printer"
              loading={busy}
              disabled={!sheet.data || wrong}
              onClick={() => void print()}
            >
              {text('paperPrint')}
            </Button>
          )}
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
