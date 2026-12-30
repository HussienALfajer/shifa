// What stands on the chosen tooth, one row for each record (the approved drawings «سن مختار»): what it
// is, how it stands and by whom; «تم اليوم»; one more word about what was just recorded; and the only
// ways to take one off.
import {
  allowedOn,
  type Detail,
  isFound,
  type Mouth,
  type ToothHeld,
  unitsWith,
} from '@shifa/dental-chart';
import { Badge, Button, IconButton } from '@shifa/ui';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { AfterDone } from '../charging/after.tsx';
import { useChargingText } from '../charging/words.ts';
import { RecordConsent } from '../consents/marks.tsx';
import { useInPlan, useIsUnaccepted } from '../plans/in-plans.tsx';
import { Answers, RecordMark } from './parts.tsx';
import type { TeethView } from './teeth-view.ts';
import {
  bridgeTeeth,
  type DentalText,
  detailsOf,
  detailWord,
  draftWords,
  listed,
  nameOf,
  saidWords,
  statusWords,
  surfacesWords,
} from './text.ts';
import type { Recording } from './use-recording.ts';

/** Still to do, or recorded in the visit that is open. */
export const isFresh = (r: ToothHeld, visitId: string | null) =>
  r.values.status === 'planned' || r.events.some((e) => e.visitId === visitId);

export const allowedNow = (r: Parameters<typeof allowedOn>[0], writing: Recording['writing']) =>
  writing === null ? [] : allowedOn(r, writing);

const WHEN = ['today', 'here', 'elsewhere'] as const;
type When = (typeof WHEN)[number];
export const whensOf = (text: DentalText) =>
  WHEN.map((value) => ({
    value,
    name: text(value === 'today' ? 'whenToday' : value === 'here' ? 'whenHere' : 'whenElsewhere'),
  }));
/** A treatment said to be in the mouth: when and where it was made can be told. */
export const isWhenAsked = ({ values }: ToothHeld) =>
  values.status !== 'planned' && !isFound(values.item) && values.item !== 'denture';

/** What can be done with a record, wherever it is shown. */
export function actsOf(rec: Recording, text: DentalText, mouth: Mouth | null) {
  return {
    done: (r: ToothHeld, doneOn: string | null = null) => {
      const draft = { kind: 'mark_done' as const, recordId: r.id, doneOn, ends: [] };
      rec.attempt(draft, {
        item: r.values.item,
        title: draftWords(text, draft, mouth),
        action: text('recordDone'),
      });
    },
    when: (r: ToothHeld, when: When) => {
      const status = when === 'today' ? 'done_here' : when === 'here' ? 'here_before' : 'elsewhere';
      const doneOn = when === 'today' ? (rec.writing?.day ?? null) : null;
      const draft = {
        kind: 'change' as const,
        recordId: r.id,
        said: { status, doneOn } as const,
        ends: [],
      };
      rec.attempt(draft, {
        item: r.values.item,
        title: draftWords(text, draft, mouth),
        action: text('recordDone'),
        telling: { no: 'lineNotChanged' },
      });
    },
    detail: (r: ToothHeld, detail: Detail) => {
      rec.write(
        { kind: 'change', recordId: r.id, said: { detail, detailText: null }, ends: [] },
        { no: 'lineNotChanged' },
      );
    },
    refer: (r: ToothHeld) => {
      const referred = !r.values.referred;
      rec.write(
        { kind: 'change', recordId: r.id, said: { referred }, ends: [] },
        { no: 'lineNotChanged' },
      );
    },
    off: (id: string) => {
      rec.write({ kind: 'remove', recordId: id, ends: [] }, { no: 'lineNotRemoved' });
    },
    wrong: (id: string, reason: string) => {
      rec.write({ kind: 'mark_wrong', recordId: id, reason, ends: [] }, { no: 'lineNotChanged' });
    },
  };
}

function Row({
  record,
  rec,
  text,
  view,
}: {
  record: ToothHeld;
  rec: Recording;
  text: DentalText;
  view: TeethView;
}) {
  const { values } = record;
  const { mouth, facts, visits } = view;
  const acts = actsOf(rec, text, mouth);
  const may = allowedNow(record, rec.writing);
  const mine = record.said?.visitId === rec.writing?.visitId;
  const name = nameOf(text, values);
  const units = mouth === null ? [] : unitsWith(mouth.records, record);
  const details = detailsOf(text, values.item);
  const by = facts.get(record.said?.id ?? '')?.byName ?? null;
  const inPlan = useInPlan(record.id);
  const charging = useChargingText();
  const isUnaccepted = useIsUnaccepted(record);
  const online = useOnline();
  const asksWhen = mine && may.includes('change') && values.status === 'existing';
  const asksDetail =
    details !== null &&
    may.includes('change') &&
    mine &&
    // Of a plan it is told when it is done, or in «…».
    values.status !== 'planned' &&
    values.detail === null &&
    values.detailText === null;
  return (
    <li
      data-testid="tooth-record"
      className="flex min-w-0 flex-col gap-2 border-t border-border-default py-2 first:border-t-0"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <RecordMark values={values} />
        <div className="flex min-w-0 flex-1 basis-(--shifa-width-24) flex-col">
          <span className="text-data leading-heading">
            <b className="font-semibold">{name}</b>{' '}
            <span className="text-200 text-text-muted">
              {[
                record.beside ? text('besideShort', { number: String(record.tooth) }) : '',
                surfacesWords(text, record.tooth ?? 0, values.surfaces),
                units.length > 1 ? bridgeTeeth(units.map((u) => u.tooth)) : '',
                ...saidWords(text, values),
              ]
                .filter((w) => w !== '')
                .join(' · ')}
            </span>
          </span>
          <small className="text-200 leading-body text-text-muted">
            {[
              statusWords(text, values, record.since),
              ...(by === null ? [] : [by]),
              ...(inPlan === null ? [] : [inPlan]),
              ...(visits.get(record.visitId)?.cancelled === true ? [text('visitCancelled')] : []),
            ].join(' · ')}
          </small>
          <span className="flex flex-wrap gap-2 pt-1 empty:hidden">
            {isUnaccepted && <Badge tone="warning">{charging('doneUnaccepted')}</Badge>}
            <RecordConsent record={record} view={view} />
          </span>
        </div>
        {may.length > 0 && (
          <div className="flex items-center gap-1">
            {may.includes('mark_done') && (
              <Button
                variant="primary"
                size="sm"
                className="rounded-pill"
                onClick={() => {
                  acts.done(record);
                }}
              >
                {text(values.referred ? 'doneThere' : 'doneToday')}
              </Button>
            )}
            <IconButton
              icon="dots"
              variant="ghost"
              size="sm"
              label={text('moreOf', { name })}
              onClick={() => {
                rec.openMore(record.id);
              }}
            />
            {/* A plan is taken off in «…»: not one slip away from «تم اليوم». */}
            {may.includes('remove') && !may.includes('mark_done') && (
              <IconButton
                icon="x"
                variant="ghost"
                size="sm"
                label={text('removeOf', { name })}
                onClick={() => {
                  acts.off(record.id);
                }}
              />
            )}
          </div>
        )}
      </div>
      <AfterDone record={record} view={view} online={online} />
      {asksWhen && isWhenAsked(record) && (
        <Answers
          label={listed([name, text(values.item === 'extracted' ? 'whenOut' : 'whenMade')])}
          ask={text(values.item === 'extracted' ? 'whenOut' : 'whenMade')}
          all={whensOf(text)}
          onPick={(when) => {
            acts.when(record, when);
          }}
        />
      )}
      {asksDetail && (
        <Answers
          label={listed([name, details.ask])}
          ask={`${details.ask}؟`}
          all={details.answers.map((d) => ({ value: d, name: detailWord(text, values.item, d) }))}
          onPick={(d) => {
            acts.detail(record, d);
          }}
        />
      )}
    </li>
  );
}

export function Records({
  records,
  ...rest
}: {
  records: readonly ToothHeld[];
  rec: Recording;
  text: DentalText;
  view: TeethView;
}) {
  return (
    <ul className="m-0 flex list-none flex-col p-0">
      {records.map((r) => (
        <Row key={r.id} record={r} {...rest} />
      ))}
    </ul>
  );
}
