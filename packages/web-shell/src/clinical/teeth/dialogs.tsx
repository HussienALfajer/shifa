// The questions that stop the work (the approved drawings «سبب القلع» and «ما ينتهي»): why a tooth is
// to be extracted and what a record ends; what else is known of a record; and what an earlier visit
// recorded by mistake.
import {
  type Detail,
  DONE_FROM,
  EXTRACTION_REASONS,
  type ExtractionReason,
  type Status,
  type ToothHeld,
} from '@shifa/dental-chart';
import {
  Button,
  Callout,
  DatePicker,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  Input,
} from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import { fullDate } from '../../appointments/time.ts';
import type { Alert } from '../alerts.tsx';
import { Answers } from './parts.tsx';
import { actsOf, allowedNow, isWhenAsked, whensOf } from './records.tsx';
import type { TeethView } from './teeth-view.ts';
import {
  type DentalText,
  detailsOf,
  detailWord,
  listed,
  nameOf,
  placeWords,
  statusWords,
} from './text.ts';
import type { Recording } from './use-recording.ts';
import type { Waiting } from './use-writing.ts';

/** The contract's limits. */
const REASON_MAX = 80;
const WRONG_MAX = 200;

function Ask({
  title,
  description,
  text,
  onClose,
  children,
}: {
  title: string;
  description: string;
  text: DentalText;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent title={title} description={description} closeLabel={text('close')}>
        <div className="flex min-w-0 flex-col gap-4">{children}</div>
      </DialogContent>
    </Dialog>
  );
}

/** Of the patient's alerts, what makes an extraction bleed. */
export function Bleeds({ alerts, text }: { alerts: readonly Alert[]; text: DentalText }) {
  return alerts
    .filter((a) => a.kind === 'anticoagulant')
    .map((a) => (
      <Callout
        key={a.historyItemId ?? a.label}
        tone="danger"
        title={text('takes', { drug: a.label ?? text('takesUnnamed') })}
      >
        {text('takesText')}
      </Callout>
    ));
}

export function Before({
  wait,
  alerts,
  text,
  onClose,
}: {
  wait: Waiting;
  alerts: readonly Alert[];
  text: DentalText;
  onClose: () => void;
}) {
  const { ends, asksReason } = wait;
  const [picked, setPicked] = useState<ExtractionReason | null>(null);
  const [own, setOwn] = useState('');
  const typed = own.trim();
  return (
    <Ask
      title={wait.title}
      description={text(asksReason ? 'beforeReason' : 'beforeEnds')}
      text={text}
      onClose={onClose}
    >
      {wait.out && <Bleeds alerts={alerts} text={text} />}
      {asksReason && (
        <>
          <Answers
            label={text('reason')}
            ask={text('reason')}
            above
            all={EXTRACTION_REASONS.filter((r) => wait.milk || r !== 'milk_tooth_due').map((r) => ({
              value: r,
              name: text(`reason_${r}`),
            }))}
            value={typed === '' ? picked : null}
            onPick={(next) => {
              setPicked(next);
              setOwn('');
            }}
          />
          <Input
            label={text('reasonOther')}
            dir="auto"
            maxLength={REASON_MAX}
            value={own}
            onValueChange={setOwn}
          />
        </>
      )}
      {ends.length > 0 && (
        <div className="flex flex-col gap-1">
          <b className="font-semibold">{text('endsWith')}</b>
          <ul className="m-0 list-disc ps-5">
            {ends.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}
      <DialogActions>
        <DialogClose variant="ghost">{text('cancel')}</DialogClose>
        <Button
          variant="primary"
          disabled={asksReason && typed === '' && picked === null}
          onClick={() => {
            onClose();
            if (!asksReason) wait.finish({});
            else if (typed !== '') wait.finish({ reasonText: typed });
            else if (picked !== null) wait.finish({ reason: picked });
          }}
        >
          {wait.action}
        </Button>
      </DialogActions>
    </Ask>
  );
}

const WHEN_OF = new Map([
  ['done_here', 'today'],
  ['here_before', 'here'],
  ['elsewhere', 'elsewhere'],
] as const satisfies readonly (readonly [Status, string])[]) as ReadonlyMap<
  Status,
  'today' | 'here' | 'elsewhere'
>;

function Wrong({
  date,
  number,
  text,
  onWrong,
}: {
  date: string;
  number: number | null;
  text: DentalText;
  onWrong: (reason: string) => void;
}) {
  const [why, setWhy] = useState('');
  return (
    <div className="flex flex-col gap-2">
      <p className="m-0 text-data leading-body">{text('wrongText', { date: fullDate(date) })}</p>
      <div className="flex min-w-0 flex-wrap items-start gap-2">
        <Input
          aria-label={text('wrongReason')}
          placeholder={text('wrongExample', { number: String(number ?? 26) })}
          dir="auto"
          maxLength={WRONG_MAX}
          value={why}
          className="min-w-0 flex-1 basis-(--shifa-width-37-5)"
          onValueChange={setWhy}
        />
        <Button
          variant="danger"
          disabled={why.trim() === ''}
          onClick={() => {
            onWrong(why.trim());
          }}
        >
          {text('wrongDo')}
        </Button>
      </div>
    </div>
  );
}

function Plan({
  record,
  today,
  text,
  onDone,
  onRefer,
}: {
  record: ToothHeld;
  today: string;
  text: DentalText;
  onDone: (day: string) => void;
  onRefer: () => void;
}) {
  const [day, setDay] = useState<string | null>(null);
  return (
    <>
      <div className="flex flex-col items-start gap-2">
        <DatePicker
          label={text('doneOtherDay')}
          openLabel={text('openCalendar')}
          value={day}
          onValueChange={setDay}
          min={DONE_FROM}
          max={today}
          maxMessage={text('notAfterToday')}
          className="w-full"
        />
        <Button
          disabled={day === null || day > today || day < DONE_FROM}
          onClick={() => {
            if (day !== null) onDone(day);
          }}
        >
          {text('recordDone')}
        </Button>
      </div>
      <Button className="self-start" onClick={onRefer}>
        {text(record.values.referred ? 'keepHere' : 'sendAway')}
      </Button>
    </>
  );
}

/** «المزيد» of a record, a note or a diagnosis, by its id. */
export function More({
  id,
  rec,
  text,
  view,
  onClose,
}: {
  id: string;
  rec: Recording;
  text: DentalText;
  view: TeethView;
  onClose: () => void;
}) {
  const { mouth, read } = view;
  if (mouth === null || read === null) return null;
  const record = mouth.records.find((r) => r.id === id);
  const word = [...mouth.notes, ...mouth.diagnoses].find((r) => r.id === id);
  const held = record ?? word;
  if (held === undefined) return null;
  const acts = actsOf(rec, text, mouth);
  const may = allowedNow(held, rec.writing);
  const close =
    <A extends unknown[]>(act: (...args: A) => void) =>
    (...args: A) => {
      onClose();
      act(...args);
    };
  const kind = text(word?.subject === 'diagnosis' ? 'diagnosis' : 'note');
  const name = record ? nameOf(text, record.values) : kind;
  const values = record?.values;
  const details = values ? detailsOf(text, values.item) : null;
  const canChange = record !== undefined && may.includes('change');
  return (
    <Ask
      title={listed([placeWords(text, held), name])}
      description={
        record ? statusWords(text, record.values, record.since) : (word?.values.text ?? '')
      }
      text={text}
      onClose={onClose}
    >
      {canChange && details !== null && (
        <Answers
          label={details.ask}
          ask={`${details.ask}:`}
          all={details.answers.map((d) => ({
            value: d,
            name: detailWord(text, record.values.item, d),
          }))}
          value={record.values.detail as Detail | null}
          onPick={close((d: Detail) => {
            acts.detail(record, d);
          })}
        />
      )}
      {record && may.includes('mark_done') && (
        <Plan
          record={record}
          today={read.today}
          text={text}
          onDone={close((day: string) => {
            acts.done(record, day);
          })}
          onRefer={close(() => {
            acts.refer(record);
          })}
        />
      )}
      {canChange && isWhenAsked(record) && (
        <Answers
          label={text(record.values.item === 'extracted' ? 'whenOut' : 'whenMade')}
          ask={text(record.values.item === 'extracted' ? 'whenOut' : 'whenMade')}
          all={whensOf(text)}
          value={WHEN_OF.get(record.values.status) ?? null}
          onPick={close((when) => {
            acts.when(record, when);
          })}
        />
      )}
      {record && may.includes('mark_done') && may.includes('remove') && (
        <Button
          variant="danger"
          className="self-start"
          onClick={close(() => {
            acts.off(record.id);
          })}
        >
          {text('removePlan')}
        </Button>
      )}
      {may.includes('mark_wrong') && (
        <Wrong
          date={held.events[0]?.day ?? held.since}
          number={held.tooth}
          text={text}
          onWrong={close((why: string) => {
            acts.wrong(id, why);
          })}
        />
      )}
    </Ask>
  );
}
