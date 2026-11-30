// The chart's actions (slice A-03-09; contract rows "Archive" and "Restore"; criteria 13, 23, 28):
// «تعديل» when `allowed.edit`, the owner's «المزيد» (merge, opening its page from A-03-10; print
// later with A-08; archive), and the questions before archiving or restoring, sent with the
// `expectedUpdatedAt` the screen shows. A 409 `stale` reloads with who saved; `patient_archived`,
// `patient_merged` or `patient_not_archived` reload too.
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Button,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '@shifa/ui';
import { useIsPhone } from '../../auth/media.ts';
import { errorFacts } from '../../client.ts';
import { useShell } from '../../providers.tsx';
import type { PatientChart } from '../data.ts';
import { usePatientText } from '../text.ts';

/** The refusals that mean the chart is not what the screen shows: read it again. */
const RELOAD = new Set(['patient_archived', 'patient_merged', 'patient_not_archived', 'not_found']);

export interface Stale {
  name: string | null;
  at: string;
}

export function ChartActions({
  chart,
  onEdit,
  onArchive,
  onMerge,
}: {
  chart: PatientChart;
  onEdit: () => void;
  onArchive: () => void;
  /** Opens the merge (A-03-10). */
  onMerge: () => void;
}) {
  const text = usePatientText();
  const phone = useIsPhone();
  const { allowed } = chart;
  const menu = allowed.archive || allowed.merge;
  if (!allowed.edit && !menu) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {allowed.edit && (
        <Button variant="secondary" startIcon="pencil" onClick={onEdit}>
          {text('edit')}
        </Button>
      )}
      {menu && (
        <Menu
          presentation={phone ? 'sheet' : 'popover'}
          onAction={(value) => {
            if (value === 'archive') onArchive();
            if (value === 'merge') onMerge();
          }}
        >
          <MenuTrigger variant="ghost" icon="dots">
            {text('more')}
          </MenuTrigger>
          <MenuContent title={text('chartActions')} closeLabel={text('close')}>
            {allowed.merge && (
              <MenuItem value="merge" icon="users">
                {text('merge')}
              </MenuItem>
            )}
            <MenuItem value="print" icon="printer" disabled hint={text('printLater')}>
              {text('print')}
            </MenuItem>
            {allowed.archive && (
              <>
                <MenuSeparator />
                <MenuItem value="archive" icon="archive" danger>
                  {text('archive')}
                </MenuItem>
              </>
            )}
          </MenuContent>
        </Menu>
      )}
    </div>
  );
}

export function StateQuestion({
  chart,
  kind,
  onClose,
  onDone,
  onStale,
}: {
  chart: PatientChart;
  kind: 'archive' | 'restore';
  onClose: () => void;
  onDone: (next: PatientChart) => void;
  /** Someone saved first (who and when), or the chart changed state: `null`. Reload either way. */
  onStale: (stale: Stale | null) => void;
}) {
  const text = usePatientText();
  const { shell } = useShell();
  const names = { name: chart.displayName, number: chart.fileNumber };

  /** A lost answer throws: the dialog stays open with `errorText` and may be pressed again. */
  async function send() {
    const path = kind === 'archive' ? '/patients/{id}/archive' : '/patients/{id}/restore';
    const { data, error } = await shell.api.POST(path, {
      params: { path: { id: chart.id } },
      body: { expectedUpdatedAt: chart.updatedAt },
    });
    if (data) {
      onDone(data);
      return;
    }
    const stale = (
      error as { error?: { stale?: { updatedAt: string; updatedByName: string | null } } }
    ).error?.stale;
    if (errorFacts(error).code === 'stale') {
      onStale({
        name: stale?.updatedByName ?? null,
        at: stale?.updatedAt ?? new Date().toISOString(),
      });
      return;
    }
    // Already archived, merged or restored by someone else: the chart, read again, says what it is.
    if (RELOAD.has(errorFacts(error).code)) {
      onStale(null);
      return;
    }
    // Anything else (a 5xx): the dialog stays open with `errorText` (review N3).
    throw new Error('archive or restore failed');
  }

  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <AlertDialogContent
        tone={kind === 'archive' ? 'danger' : 'info'}
        title={text(kind === 'archive' ? 'archiveAsk' : 'restoreAsk', names)}
        description={text(kind === 'archive' ? 'archiveAskText' : 'restoreAskText', names)}
      >
        <AlertDialogCancel>{text('back')}</AlertDialogCancel>
        <AlertDialogAction
          variant={kind === 'archive' ? 'danger' : 'primary'}
          onAction={send}
          errorText={text('stateFailed')}
        >
          {text(kind === 'archive' ? 'archive' : 'restore')}
        </AlertDialogAction>
      </AlertDialogContent>
    </AlertDialog>
  );
}
