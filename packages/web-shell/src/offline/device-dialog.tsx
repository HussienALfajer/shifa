// «تسجيل هذا الجهاز» (slice A-05-13; OD-181: built without a drawing from @shifa/ui's Dialog,
// Input and Callout, shown to the owner in the PR's screenshots). States: first run (a label
// offered: «استقبال-1», or the label kept on this browser), `label_taken` under the field, saving,
// a device of another member (`device_mismatch`, «سُجّل هذا الجهاز لعضو آخر»), and a write refused
// for want of a device. «لاحقًا» closes it; the board stays readable, and writes ask again.
import {
  Button,
  Callout,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  Input,
  useToast,
} from '@shifa/ui';
import { useState } from 'react';
import { useQueueText } from '../queue/text.ts';
import { type DeviceState, keptDevice } from './device.ts';

const LABEL_MAX = 40;

export function DeviceDialog({ device, tenantId }: { device: DeviceState; tenantId: string }) {
  if (device.asking === null) return null;
  return <Asking device={device} tenantId={tenantId} />;
}

function Asking({ device, tenantId }: { device: DeviceState; tenantId: string }) {
  const text = useQueueText();
  const toast = useToast();
  const [label, setLabel] = useState(
    () => keptDevice(tenantId)?.label ?? text('deviceSuggested', { n: 1 }),
  );
  const [problem, setProblem] = useState<'taken' | 'failed' | 'mismatch' | null>(
    device.asking === 'mismatch' ? 'mismatch' : null,
  );
  const [busy, setBusy] = useState(false);
  const trimmed = label.trim();

  async function save() {
    if (trimmed === '' || busy) return;
    setBusy(true);
    setProblem(null);
    const answer = await device.register(trimmed);
    setBusy(false);
    if (answer.kind === 'ok') {
      toast.show({ title: text('deviceSaved', { label: answer.device.label }), type: 'success' });
      return;
    }
    if (answer.kind === 'refused' && answer.code === 'label_taken') setProblem('taken');
    else if (answer.kind === 'refused' && answer.code === 'device_mismatch') setProblem('mismatch');
    else setProblem('failed');
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) device.close();
      }}
    >
      <DialogContent title={text('deviceTitle')} description={text('deviceBody')}>
        <div data-testid="device-dialog" className="flex flex-col gap-3">
          {problem === 'mismatch' && <Callout tone="warning">{text('deviceMismatch')}</Callout>}
          {device.asking === 'required' && problem === null && (
            <Callout tone="info">{text('deviceRequired')}</Callout>
          )}
          {problem === 'failed' && <Callout tone="danger">{text('deviceFailed')}</Callout>}
          <Input
            label={text('deviceLabel')}
            hint={text('deviceLabelHint')}
            value={label}
            maxLength={LABEL_MAX}
            onValueChange={(value) => {
              setLabel(value);
              if (problem === 'taken') setProblem(null);
            }}
            {...(problem === 'taken' ? { error: text('deviceLabelTaken') } : {})}
          />
        </div>
        <DialogActions>
          <DialogClose>{text('deviceLater')}</DialogClose>
          <Button
            variant="primary"
            loading={busy}
            disabled={trimmed === ''}
            onClick={() => void save()}
          >
            {text('deviceSave')}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
