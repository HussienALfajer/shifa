// How the consent to a treatment stands, beside it wherever it is shown (slice B-02-10; spec B-02c criteria
// 12, 13; design/screens/dental-plans/warn*): what is missing while it is still to be done, and what was
// kept when it was done without one.
import type { Schemas } from '@shifa/api-client-ts';
import type { ToothHeld } from '@shifa/dental-chart';
import { Badge } from '@shifa/ui';
import { dayClock } from '../../appointments/time.ts';
import type { PlanItem } from '../plans/draft.ts';
import { useItemOf } from '../plans/in-plans.tsx';
import type { TeethView } from '../teeth/teeth-view.ts';
import { useConsentsHere } from './consents.tsx';
import { needOf } from './stands.ts';
import { type ConsentsText, useConsentsText } from './text.ts';

type Missing = Schemas['ConsentStanding'];
type Word = Schemas['PlanItemConsent']['word'];

const STANDS = {
  none: 'standsNone',
  refused: 'standsRefused',
  withdrawn: 'standsWithdrawn',
  old: 'standsOld',
} as const;
const KEPT = {
  none: 'keptNone',
  refused: 'keptRefused',
  withdrawn: 'keptWithdrawn',
  old: 'keptOld',
} as const;

function Mark({ word, isDone, text }: { word: Missing; isDone: boolean; text: ConsentsText }) {
  return <Badge tone="warning">{text((isDone ? KEPT : STANDS)[word])}</Badge>;
}
const missing = (word: Word | undefined | null): Missing | null =>
  word === undefined || word === null || word === 'signed' ? null : word;

/** Of a treatment in the list of its plan. */
export function ItemConsent({ item }: { item: PlanItem }) {
  const place = useConsentsHere();
  const own = useConsentsText();
  const text = place?.words.text ?? own;
  const isDone = item.state === 'done';
  if (!isDone && item.state !== 'offered' && item.state !== 'accepted') return null;
  // What was signed or refused since the plan was read is in the consents' own read.
  const now = place?.read.data?.needs.find((n) => n.planItemId === item.id);
  const word = missing(isDone ? item.consent?.word : (now?.word ?? item.consent?.word));
  return word === null ? null : <Mark {...{ word, isDone, text }} />;
}

/**
 * What was kept with work of this page by its last command; null: its consent is in order; undefined: this
 * page has no such command.
 */
function keptOf(
  record: Pick<ToothHeld, 'events'>,
  { wentOn, charged }: Pick<TeethView, 'wentOn' | 'charged'>,
): Missing | 'here' | null | undefined {
  const undone = new Set<string>();
  for (const event of record.events.toReversed()) {
    if (event.kind === 'undone') undone.add(event.undoes);
    else if (!undone.has(event.id)) {
      if (wentOn.has(event.commandId)) return 'here';
      const told = charged.get(event.commandId);
      if (told !== undefined) return told.consent;
    }
  }
  return undefined;
}

/** What the clinic keeps with work that was done without a consent in order, who did it and when. */
export function KeptWithout({
  recordId,
  view,
}: {
  recordId: string;
  view: Pick<TeethView, 'read'>;
}) {
  const place = useConsentsHere();
  const own = useConsentsText();
  const text = place?.words.text ?? own;
  const { read } = view;
  const kept = read?.withoutConsent.find((w) => w.recordIds.includes(recordId));
  if (!read || !kept) return null;
  const when = dayClock(kept.at, read.timeZone, read.today);
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      <Mark word={kept.word} isDone text={text} />
      <span className="text-200 leading-body text-text-muted">
        {kept.byName === null
          ? text('keptAt', { when })
          : text('keptBy', { name: kept.byName, when })}
      </span>
    </span>
  );
}

/** Of a record on its tooth. */
export function RecordConsent({ record, view }: { record: ToothHeld; view: TeethView }) {
  const place = useConsentsHere();
  const own = useConsentsText();
  const text = place?.words.text ?? own;
  const item = useItemOf(record.id);
  const { status, referred } = record.values;
  if (record.ended !== null || referred) return null;
  if (status === 'planned') {
    const need = needOf(place?.read.data, [record.id]);
    const word = missing(need === null ? item?.consent?.word : need.word);
    return word === null ? null : <Mark {...{ word, isDone: false, text }} />;
  }
  if (status !== 'done_here') return null;
  const kept = keptOf(record, view);
  if (kept === 'here') return <Badge tone="warning">{text('keptOffline')}</Badge>;
  if (kept !== undefined) {
    return kept === null ? null : <Mark {...{ word: kept, isDone: true, text }} />;
  }
  return <KeptWithout recordId={record.id} view={view} />;
}
