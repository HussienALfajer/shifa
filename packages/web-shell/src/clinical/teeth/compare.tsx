// Two records of one tooth, side by side (the approved drawings «تعارض» and «ملفان مدموجان»): what one
// person and another recorded at the same time, or what two merged charts say. Nothing is merged by
// itself: the person keeps one, or both where they can stand together.
import {
  type Held,
  type Question,
  type ToothEvent,
  type ToothHeld,
  type ToothValues,
} from '@shifa/dental-chart';
import { Button, Dialog, DialogContent } from '@shifa/ui';
import { momentOn } from '../text.ts';
import type { Clash, TeethView } from './teeth-view.ts';
import {
  type DentalText,
  draftWords,
  endedWords,
  listed,
  placeWords,
  planName,
  saidWords,
  surfacesWords,
} from './text.ts';
import type { Recording } from './use-recording.ts';
import type { TeethPage } from './use-teeth.ts';

interface SideProps {
  title: string;
  lines: readonly string[];
  mine?: boolean | undefined;
  /** The choice of this side alone; none where it cannot be. */
  keep?: { words: string; go: () => void } | undefined;
}
function Side({ title, lines, mine = false, keep, first }: SideProps & { first: boolean }) {
  return (
    <section
      aria-label={title}
      className={`flex min-w-0 flex-col gap-2 rounded-control border p-3 ${mine ? 'border-brand-primary' : 'border-border-strong'}`}
    >
      <h3 className="m-0 text-caption leading-heading font-semibold text-text-muted">{title}</h3>
      <ul className="m-0 flex flex-1 list-none flex-col gap-1 p-0">
        {lines.map((line) => (
          <li key={line} dir="auto" className="text-body leading-body break-words">
            {line}
          </li>
        ))}
      </ul>
      {keep !== undefined && (
        <div>
          <Button variant={first ? 'primary' : 'secondary'} size="sm" onClick={keep.go}>
            {keep.words}
          </Button>
        </div>
      )}
    </section>
  );
}

function Compared({
  title,
  description,
  sides,
  both,
  ended,
  text,
  onClose,
}: {
  title: string;
  description: string;
  sides: readonly SideProps[];
  both: { words: string; go: () => void } | null;
  /** What ends if both are kept. */
  ended?: string | undefined;
  text: DentalText;
  onClose: () => void;
}) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent title={title} description={description} closeLabel={text('close')}>
        <div className="flex min-w-0 flex-col gap-4">
          <div className="grid gap-3 md:grid-cols-2">
            {sides.map((side) => (
              // Where both can stand, keeping both is what loses nothing.
              <Side key={side.title} {...side} first={side.mine === true && both === null} />
            ))}
          </div>
          {both !== null && (
            <div className="flex flex-col items-start gap-2">
              {ended !== undefined && ended !== '' && (
                <p className="m-0 text-data leading-body text-text-muted">
                  {text('bothEnd', { what: ended })}
                </p>
              )}
              <Button variant="primary" onClick={both.go}>
                {both.words}
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** «نخر: الإطباقي · العمق: سطحي». */
function valuesWords(text: DentalText, tooth: number | null, values: ToothValues): string {
  const where = surfacesWords(text, tooth ?? 0, values.surfaces);
  const name = planName(text, values);
  return [where === '' ? name : `${name}: ${where}`, ...saidWords(text, values)].join(' · ');
}
function heldWords(text: DentalText, r: Held): string {
  if (r.subject === 'tooth') {
    const own = r as ToothHeld;
    const words = valuesWords(text, own.tooth, own.values);
    return own.area === null ? words : listed([words, placeWords(text, own)]);
  }
  if (r.subject === 'dentition') {
    const { dentition } = r.values as { dentition: 'primary' };
    return text('teethKindOf', { kind: text(`dentition_${dentition}`) });
  }
  const { text: words } = r.values as { text: string };
  return `${text(r.subject === 'note' ? 'noteLabel' : 'diagnosisLabel')} ${words}`;
}
/** One event of another person's; null: it only follows from another of them. */
function eventWords(text: DentalText, { mouth }: TeethView, e: ToothEvent): string | null {
  const held =
    mouth === null
      ? undefined
      : [...mouth.records, ...mouth.notes, ...mouth.diagnoses, ...mouth.dentitions].find(
          (r) => r.id === e.recordId,
        );
  const what =
    held === undefined
      ? text('didRecord', { number: String(e.tooth ?? '') })
      : heldWords(text, held);
  if (e.kind === 'ended')
    return e.end.byRecordId === null && held !== undefined
      ? `${what} (${text('endedWrong', { reason: e.end.reason ?? '' })})`
      : null;
  if (e.kind === 'undone') return text('didRemoved', { what });
  if (e.subject === 'tooth' && 'values' in e) return valuesWords(text, e.tooth, e.values);
  return what;
}

export function CompareClash({
  clash,
  page: { saver, view },
  createdAt,
  text,
  onClose,
}: {
  clash: Clash;
  page: TeethPage;
  /** The visit's: a time of its day needs no date. */
  createdAt: string;
  text: DentalText;
  onClose: () => void;
}) {
  const { mouth, facts, read } = view;
  const can = saver.choices(clash);
  const at = (moment: string) =>
    momentOn(moment, { createdAt, timeZone: read?.timeZone ?? 'Asia/Damascus' });
  const [first] = clash.mine;
  const theirs = clash.theirs.flatMap((e) => eventWords(text, view, e) ?? []);
  const last = clash.theirs.at(-1);
  const theirAt = last ? (facts.get(last.id)?.at ?? null) : null;
  const names = clash.by.filter((b) => b !== null);
  const name = names.length === 0 ? null : names.join('، ');
  const time = theirAt === null ? '' : at(theirAt);
  const keep = (which: 'both' | 'mine' | 'theirs') => () => {
    saver.choose(clash, which);
    onClose();
  };
  const [tooth = 0] = clash.teeth;
  const mine = clash.mine.map(({ draft, teeth }) =>
    draft.kind === 'add' && draft.item !== 'bridge' && draft.parts.length === 1
      ? valuesWords(text, tooth, {
          surfaces: [],
          detail: null,
          detailText: null,
          reason: null,
          reasonText: null,
          referred: false,
          doneOn: null,
          groupId: null,
          role: null,
          status: 'existing',
          item: draft.item,
          ...draft.said,
        })
      : draftWords(text, draft, mouth, teeth),
  );
  return (
    <Compared
      title={
        tooth === 0
          ? text('compareMouth')
          : text('compareTitle', { number: clash.teeth.join('، ') })
      }
      description={text(can.theirs === 'dropped' && !can.both ? 'compareDropped' : 'compareText')}
      sides={[
        {
          title: text('mine', { time: first ? at(first.deviceTime) : '' }),
          lines: mine,
          mine: true,
          keep: can.mine ? { words: text('keepMine'), go: keep('mine') } : undefined,
        },
        {
          title: name === null ? text('theirsNoName', { time }) : text('theirs', { name, time }),
          lines: theirs,
          keep: {
            words: name === null ? text('keepTheirsNoName') : text('keepTheirs', { name }),
            go: keep('theirs'),
          },
        },
      ]}
      both={can.both ? { words: text('keepBoth'), go: keep('both') } : null}
      ended={
        can.both && mouth !== null
          ? endedWords(text, mouth, null, saver.endsWithBoth(clash))
          : undefined
      }
      text={text}
      onClose={onClose}
    />
  );
}

/** What two merged charts say of a tooth: the dentist says which is true. */
export function CompareMerged({
  question,
  page: { saver, view },
  rec,
  text,
  onClose,
}: {
  question: Question;
  page: TeethPage;
  rec: Recording;
  text: DentalText;
  onClose: () => void;
}) {
  const { mouth } = view;
  if (mouth === null) return null;
  const all = [...mouth.records, ...mouth.notes, ...mouth.diagnoses, ...mouth.dentitions];
  const { charts, tooth } = question;
  const answer = (keep: readonly string[]) => ({
    kind: 'settle' as const,
    recordId: crypto.randomUUID(),
    tooth: tooth === 0 ? null : tooth,
    keep,
    ends: [],
  });
  const choose = (keep: readonly string[]) => {
    onClose();
    rec.write(answer(keep));
  };
  const titleOf = (i: number) => {
    if (i === 0) return text('mergedHere');
    return charts.length > 2 ? `${text('mergedOther')} ${String(i)}` : text('mergedOther');
  };
  const both = charts.flat();
  const canBoth = charts.length > 1 && 'ends' in saver.check(answer(both));
  return (
    <Compared
      title={tooth === 0 ? text('compareMouth') : text('compareTitle', { number: String(tooth) })}
      description={text('mergedCompare')}
      sides={charts.map((ids, i) => ({
        title: titleOf(i),
        lines: ids.flatMap((id) => {
          const held = all.find((r) => r.id === id);
          return held === undefined ? [] : [heldWords(text, held)];
        }),
        mine: i === 0,
        keep: {
          words:
            i === 0
              ? text('keepHereChart')
              : charts.length > 2
                ? `${text('keepOtherChart')} ${String(i)}`
                : text('keepOtherChart'),
          go: () => {
            choose(ids);
          },
        },
      }))}
      both={
        charts.length === 1
          ? {
              words: text('mergedDrop'),
              go: () => {
                choose([]);
              },
            }
          : canBoth
            ? {
                words: text('keepBoth'),
                go: () => {
                  choose(both);
                },
              }
            : null
      }
      text={text}
      onClose={onClose}
    />
  );
}
