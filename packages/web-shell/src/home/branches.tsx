// «الفروع» and «الدور اليوم في أي فرع؟» (slice A-13-03; spec A-13 criteria 17, 18, 28; drawing `A13Home`):
// in «كل الفروع» each branch is a line that goes to it, and the board first asks for its branch.
import { BranchLines, Button, Dialog, DialogContent, WaitingList } from '@shifa/ui';
import { useText } from '../text.ts';
import type { HomeBranch } from './data.ts';
import { useHomeText } from './words.ts';

const NONE = '—';

export function Branches({
  lines,
  onOpen,
}: {
  lines: readonly HomeBranch[];
  /** Null where nothing may be switched. */
  onOpen: ((branchId: string) => void) | null;
}) {
  const text = useHomeText();
  const ofQueue = [text('queueWaiting'), text('done')] as const;
  const ofMoney = [text('headUnpaid'), text('headDrawers')] as const;
  const queues = lines.some((line) => line.queue !== null);
  // A member may have the queue of one branch and the accounts of another.
  const mixed = queues && lines.some((line) => line.queue === null && line.billing !== null);
  const figures = ({ working, queue, billing }: HomeBranch): readonly [string, string] | string => {
    if (queue) return working ? [String(queue.waiting), String(queue.done)] : text('noShift');
    if (!billing) return [NONE, NONE];
    const { unpaidToday, openSessions } = billing;
    // Money may still be open where nobody works today.
    return working || unpaidToday + openSessions > 0
      ? [String(unpaidToday), String(openSessions)]
      : text('noShift');
  };
  return (
    <BranchLines
      aria-label={text('branches')}
      heads={{
        name: text('headBranch'),
        figures: mixed ? ['', ''] : queues ? ofQueue : ofMoney,
        waiting: text('headWaits'),
      }}
      waitingShort={text('headWaitsShort')}
      lines={lines.map((line) => ({
        key: line.branchId,
        name: line.name,
        figures: figures(line),
        ...(mixed ? { labels: line.queue ? ofQueue : ofMoney } : {}),
        waiting: line.items === null ? NONE : String(line.items),
        ...(onOpen === null
          ? {}
          : {
              onOpen: () => {
                onOpen(line.branchId);
              },
            }),
      }))}
    />
  );
}

export interface AskedBranch {
  id: string;
  name: string;
  /** Null while its day is not known. */
  day: { working: boolean; waiting: number } | null;
}

export function AskBranch({
  branches,
  onPick,
  onClose,
}: {
  branches: readonly AskedBranch[];
  onPick: (branchId: string) => void;
  onClose: () => void;
}) {
  const text = useHomeText();
  const common = useText();
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent title={text('askTitle')} closeLabel={common('close')}>
        <WaitingList
          aria-label={text('askTitle')}
          items={branches.map(({ id, name, day }) => ({
            key: id,
            name,
            ...(day === null
              ? {}
              : { detail: day.working ? text('askWaiting', { n: day.waiting }) : text('askOff') }),
            onOpen: () => {
              onPick(id);
            },
          }))}
        />
        <div className="mt-4 flex justify-end">
          <Button variant="secondary" className="max-md:w-full" onClick={onClose}>
            {text('cancel')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
