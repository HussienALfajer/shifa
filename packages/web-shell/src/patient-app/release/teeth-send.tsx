// Sending the mouth to the patient's app (slice B-01-07; spec B-01b criteria 11, 12, 18;
// design/screens/dental-chart/send-*): first how the patient will see it, then one press. What changed
// between the two is shown again before it goes.
import {
  Button,
  Callout,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  SkeletonGroup,
  SkeletonText,
  useToast,
} from '@shifa/ui';
import { useState } from 'react';
import type { Visit } from '../../clinical/data.ts';
import { useDentalText } from '../../clinical/teeth/text.ts';
import { useClinicAppText } from '../text.ts';
import { isShown } from './badges.tsx';
import {
  REFUSAL_WORD,
  type ReleasedTeeth,
  type ReleaseRefusal,
  useTeethCopy,
  useTeethWrites,
  type VisitRelease,
} from './data.ts';
import { PatientMouth } from './patient-mouth.tsx';
import { Changes } from './teeth-card.tsx';

export function SendTeeth({
  tenantId,
  visit,
  teeth,
  account,
  online,
  onClose,
}: {
  tenantId: string;
  visit: Visit;
  teeth: ReleasedTeeth;
  account: VisitRelease['account'];
  online: boolean;
  onClose: () => void;
}) {
  const text = useDentalText();
  const words = useClinicAppText();
  const toast = useToast();
  const { data, isError, isFetching, refetch } = useTeethCopy(tenantId, visit.id);
  const writes = useTeethWrites(tenantId, visit.id);
  const [problem, setProblem] = useState<ReleaseRefusal | null>(null);
  const ready = data === undefined || typeof data === 'string' ? null : data;
  // The answer of the preview itself, before anything was pressed.
  const why = problem ?? (typeof data === 'string' ? data : null);
  const { release, changes } = teeth;
  const isAgain = isShown(release);
  const busy = writes.busy !== null;
  const hasAccount = account !== 'none';

  const send = async () => {
    if (ready === null) return;
    setProblem(null);
    const refusal = await writes.send(ready.versions, release.version);
    if (refusal !== null) {
      setProblem(refusal);
      if (refusal === 'stale') await refetch();
      return;
    }
    toast.show({ type: 'success', title: text(hasAccount ? 'barSent' : 'barKept') });
    onClose();
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent
        title={text(isAgain ? 'previewTitleAgain' : 'previewTitle')}
        description={text('previewText', {
          to: ready?.copy.to ?? 'self',
          sex: visit.patient.sex,
        })}
        closeLabel={text('close')}
      >
        {!hasAccount && (
          <Callout tone="warning" title={text('previewNoAccountTitle', { sex: visit.patient.sex })}>
            {text('previewNoAccountText', { sex: visit.patient.sex })}
          </Callout>
        )}
        {why !== null && (
          <Callout tone="warning" data-testid="send-problem">
            {why === 'stale' && ready !== null
              ? text('previewStale')
              : why === 'unsettled'
                ? text('sendUnsettled')
                : words(REFUSAL_WORD[why])}
          </Callout>
        )}
        {isAgain && changes.length > 0 && <Changes changes={changes} text={text} />}
        {isError && !isFetching ? (
          <Callout
            tone="danger"
            action={
              <Button size="sm" onClick={() => void refetch()}>
                {text('retry')}
              </Button>
            }
          >
            {text('previewFailed')}
          </Callout>
        ) : ready === null ? (
          data === undefined && (
            <SkeletonGroup label={words('releaseLoading')}>
              <SkeletonText lines={6} />
            </SkeletonGroup>
          )
        ) : (
          <PatientMouth copy={ready.copy} name={visit.patient.displayName} text={text} />
        )}
        <DialogActions className="sticky -bottom-(--shifa-inset-surface) z-1 -mt-3 -mb-(--shifa-inset-surface) bg-bg-surface pt-3 pb-(--shifa-inset-surface)">
          <DialogClose variant="ghost">{text('notNow')}</DialogClose>
          <Button
            variant="primary"
            loading={busy}
            disabled={!online || ready === null || isFetching}
            onClick={() => void send()}
          >
            {text(hasAccount ? 'previewSend' : 'previewKeep')}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
