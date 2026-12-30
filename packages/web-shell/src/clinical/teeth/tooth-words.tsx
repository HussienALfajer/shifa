// Under what stands on the chosen tooth: what was there before, its diagnoses and its note, what was
// ended and why, and what is kept from the tooth it took the place of. The words are the dentist's
// alone; what is begun stays on its tooth until it is saved.
import {
  DIAGNOSIS_KINDS,
  type DiagnosisKind,
  type Held,
  isMilk,
  type Mouth,
  sharesPlace,
  standing,
  type ToothHeld,
} from '@shifa/dental-chart';
import { Button, IconButton, Input, Textarea, ToggleChip } from '@shifa/ui';
import type { ReactNode } from 'react';
import { fullDate } from '../../appointments/time.ts';
import { Film, useFilmViewer } from './film.tsx';
import { photosOf } from './history.tsx';
import { Answers, CARD, QUIET, ROW } from './parts.tsx';
import type { ReadSubject } from './reading-over.tsx';
import { actsOf, allowedNow, isFresh, Records } from './records.tsx';
import type { TeethView } from './teeth-view.ts';
import { type DentalText, listed, nameOf, planName, surfacesWords } from './text.ts';
import type { Reading } from './use-reading.ts';
import { type Recording, recordsAt } from './use-recording.ts';

/** The contract's limits. */
const NOTE_MAX = 300;
const DIAGNOSIS_MAX = 200;

export const noteKey = (n: number) => `note:${String(n)}`;
const diagnosisKey = (n: number) => `diagnosis:${String(n)}`;
/** What the typed diagnosis is of: kept with its words, or it would come back as another kind. */
const kindKey = (n: number) => `kind:${String(n)}`;

interface Shared {
  n: number;
  mouth: Mouth;
  rec: Recording;
  text: DentalText;
  view: TeethView;
}

/** A note or a diagnosis with what may be done with it. */
function Word({
  word,
  label,
  name,
  children,
  rec,
  text,
}: {
  word: Held<'note' | 'diagnosis'>;
  label: string;
  name: string;
  children: ReactNode;
  rec: Recording;
  text: DentalText;
}) {
  const may = allowedNow(word, rec.writing);
  return (
    <div className="flex min-w-0 items-start gap-1">
      <p className="m-0 min-w-0 flex-1 text-200 leading-body break-words whitespace-pre-wrap">
        <b className="font-semibold">{label} </b>
        {children}
      </p>
      {may.includes('mark_wrong') && (
        <IconButton
          icon="dots"
          variant="ghost"
          size="sm"
          label={text('moreOf', { name })}
          onClick={() => {
            rec.openMore(word.id);
          }}
        />
      )}
      {may.includes('remove') && (
        <IconButton
          icon="x"
          variant="ghost"
          size="sm"
          label={text('removeOf', { name })}
          onClick={() => {
            actsOf(rec, text, null).off(word.id);
          }}
        />
      )}
    </div>
  );
}

/** Why a record no longer stands; null: it was only taken off again in its own visit. */
function whyEnded(text: DentalText, r: Held): string | null {
  const { ended } = r;
  if (ended === null) return null;
  if (ended.how === 'wrong') return text('endedWrong', { reason: ended.reason ?? '' });
  if (ended.how === 'undone') {
    const by = r.events.find((e) => e.id === ended.eventId);
    return by?.command === 'set_aside' ? text('endedNotChosen') : null;
  }
  return text(ended.byRecordId === null ? 'endedMerged' : 'endedReplaced');
}
const wordsOf = (text: DentalText, r: Held): string => {
  if (r.subject === 'tooth') {
    const { values, tooth } = r as ToothHeld;
    return listed([planName(text, values), surfacesWords(text, tooth ?? 0, values.surfaces)]);
  }
  const { text: words } = r.values as { text: string };
  return `${text(r.subject === 'note' ? 'noteLabel' : 'diagnosisLabel')} ${words}`;
};

const endedOf = ({ n, mouth, view, text }: Pick<Shared, 'n' | 'mouth' | 'view' | 'text'>) =>
  [...mouth.records, ...mouth.diagnoses, ...mouth.notes]
    .filter((r) => r.tooth === n)
    .flatMap((r) => {
      const why = whyEnded(text, r);
      if (why === null || r.ended === null) return [];
      const by = view.facts.get(r.ended.eventId)?.byName;
      return [
        <p key={r.id} data-testid="ended-record" className={QUIET}>
          <s>{wordsOf(text, r)}</s>
          {` ${[why, ...(by ? [by] : []), fullDate(r.ended.on)].join(' · ')}`}
        </p>,
      ];
    });

function NoteField({ n, rec, text, old }: Pick<Shared, 'n' | 'rec' | 'text'> & { old: string }) {
  const key = noteKey(n);
  const words = rec.drafts[key] ?? old;
  return (
    <div className="flex flex-col items-start gap-2">
      <Textarea
        aria-label={text('noteField', { number: String(n) })}
        dir="auto"
        rows={2}
        maxLength={NOTE_MAX}
        value={words}
        className="w-full"
        onValueChange={(next) => {
          rec.draft(key, next === old ? null : next);
        }}
      />
      <Button
        variant="primary"
        size="sm"
        disabled={words.trim() === old || words.trim() === ''}
        onClick={() => {
          const done = rec.write({
            kind: 'note',
            recordId: crypto.randomUUID(),
            tooth: n,
            text: words.trim(),
            ends: [],
          });
          if (!done) return;
          rec.draft(key, null);
          rec.toggleWords(n, 'note');
        }}
      >
        {text('noteSave')}
      </Button>
    </div>
  );
}

function DiagnosisField({
  n,
  rec,
  text,
  view,
  held,
}: Pick<Shared, 'n' | 'rec' | 'text' | 'view'> & { held: readonly Held<'diagnosis'>[] }) {
  const key = diagnosisKey(n);
  const own = rec.drafts[key] ?? '';
  const kind: DiagnosisKind = DIAGNOSIS_KINDS.find((k) => k === rec.drafts[kindKey(n)]) ?? 'pulp';
  const type = (next: string) => {
    rec.draft(key, next === '' ? null : next);
    if (next === '') rec.draft(kindKey(n), null);
  };
  const list = view.read?.diagnosisList ?? null;
  const add = (
    diagnosis: Extract<Parameters<Recording['write']>[0], { kind: 'diagnosis' }>['diagnosis'],
  ) =>
    rec.write({ kind: 'diagnosis', recordId: crypto.randomUUID(), tooth: n, diagnosis, ends: [] });
  return (
    <div className="flex flex-col items-start gap-2">
      {list === null ? (
        <p className={QUIET}>{text('diagnosisUnreviewed')}</p>
      ) : (
        <fieldset aria-label={text('diagnosis')} className={`m-0 border-0 p-0 ${ROW}`}>
          {list.items.map((d) => {
            const old = held.find((h) => h.values.code === d.code);
            const isFixed = old !== undefined && !allowedNow(old, rec.writing).includes('remove');
            return (
              <ToggleChip
                key={d.code}
                pressed={old !== undefined}
                disabled={isFixed}
                onClick={() => {
                  if (old) actsOf(rec, text, null).off(old.id);
                  else
                    add({ code: d.code, listVersion: list.version, kind: d.kind, text: d.nameAr });
                }}
              >
                {d.nameAr}
              </ToggleChip>
            );
          })}
        </fieldset>
      )}
      <div className="flex w-full min-w-0 items-start gap-2">
        <Input
          aria-label={text('diagnosisField')}
          placeholder={text('diagnosisHint')}
          dir="auto"
          maxLength={DIAGNOSIS_MAX}
          value={own}
          className="min-w-0 flex-1"
          onValueChange={type}
        />
        <Button
          disabled={own.trim() === ''}
          onClick={() => {
            if (add({ code: null, listVersion: null, kind, text: own.trim() })) type('');
          }}
        >
          {text('diagnosisAdd')}
        </Button>
      </div>
      {own.trim() !== '' && (
        <Answers
          label={text('diagnosisKind')}
          ask={`${text('diagnosisKind')}:`}
          all={DIAGNOSIS_KINDS.map((k) => ({ value: k, name: text(`kind_${k}`) }))}
          value={kind}
          onPick={(next) => {
            rec.draft(kindKey(n), next);
          }}
        />
      )}
    </div>
  );
}

/** The photos that show this tooth (spec B-01b criterion 4). */
function Photos({
  n,
  reading,
  subject,
  text,
}: Pick<Shared, 'n' | 'text'> & { reading: Reading; subject: ReadSubject }) {
  const photos = photosOf(reading.page.view.read?.photos ?? [], n, reading.day);
  const { open, viewer } = useFilmViewer(subject, photos);
  if (photos.length === 0) return viewer;
  return (
    <>
      <ul
        aria-label={text('photosOf', { number: String(n) })}
        className="m-0 flex list-none flex-wrap gap-2 p-0"
      >
        {photos.map((p) => (
          <li key={p.id} className="flex flex-col items-center gap-1 text-200 tabular-nums">
            <Film
              of={subject}
              photo={p}
              text={text}
              onOpen={() => {
                open(p.id);
              }}
            />
            {fullDate(p.paperDate)}
          </li>
        ))}
      </ul>
      {viewer}
    </>
  );
}

/** A milk tooth can also stay where the permanent one never came. */
const canSwap = ({ teeth, records }: Mouth, n: number) =>
  teeth.dentition === 'mixed'
    ? isMilk(n) || n % 10 <= 5
    : teeth.dentition === 'permanent' &&
      (isMilk(n) ||
        (n % 10 <= 5 &&
          standing(records).some((r) => r.tooth === n && r.values.item === 'missing')));

export function ToothWords({
  n,
  mouth,
  rec,
  text,
  view,
  reading,
  subject,
}: Shared & { reading: Reading; subject: ReadSubject }) {
  const all = recordsAt(mouth, n);
  const visitId = view.read?.writing?.visitId ?? rec.visitId;
  const rest = all.filter((r) => !isFresh(r, visitId));
  const notes = standing(mouth.notes).filter((r) => r.tooth === n);
  const diagnoses = standing(mouth.diagnoses).filter((r) => r.tooth === n);
  const note = notes.at(-1)?.values.text ?? '';
  const other = sharesPlace(n);
  const kept = other !== null && mouth.teeth.dentition !== 'primary' ? recordsAt(mouth, other) : [];
  const writes = rec.writing?.by === 'dentist';
  const open = rec.wordsOpen(n);
  const ended = endedOf({ n, mouth, view, text });
  const acts = rec.writing !== null && (writes || canSwap(mouth, n));
  return (
    <section aria-label={text('recordedOn', { number: String(n) })} className={CARD}>
      {rest.length > 0 && <Records records={rest} rec={rec} text={text} view={view} />}
      {all.length === 0 && <p className={QUIET}>{text('nothingOn')}</p>}
      {diagnoses.map((d) => (
        <Word
          key={d.id}
          word={d}
          label={text('diagnosisLabel')}
          name={d.values.text}
          rec={rec}
          text={text}
        >
          {d.values.text}
        </Word>
      ))}
      {notes.map((r) => (
        <Word
          key={r.id}
          word={r}
          label={text('noteLabel')}
          name={text('note')}
          rec={rec}
          text={text}
        >
          {r.values.text}
        </Word>
      ))}
      {ended}
      {kept.length > 0 && (
        <p className={QUIET}>
          {text(isMilk(n) ? 'keptPermanent' : 'keptMilk', {
            number: String(other),
            what: listed(kept.map((r) => nameOf(text, r.values))),
          })}
        </p>
      )}
      <Photos n={n} reading={reading} subject={subject} text={text} />
      <div className={ROW}>
        <Button
          size="sm"
          className="rounded-pill"
          onClick={() => {
            reading.setOpen({ kind: 'history', tooth: n });
          }}
        >
          {text('history')}
        </Button>
        {subject.adds && reading.day === null && (
          <Button
            size="sm"
            className="rounded-pill"
            onClick={() => {
              reading.setOpen({ kind: 'photo', tooth: n });
            }}
          >
            {text('photoAdd')}
          </Button>
        )}
      </div>
      {acts && (
        <div className={ROW}>
          {writes && (
            <>
              <Button
                size="sm"
                className="rounded-pill"
                aria-expanded={open === 'diagnosis'}
                onClick={() => {
                  rec.toggleWords(n, 'diagnosis');
                }}
              >
                {text('diagnosis')}
              </Button>
              <Button
                size="sm"
                className="rounded-pill"
                aria-expanded={open === 'note'}
                onClick={() => {
                  rec.toggleWords(n, 'note');
                }}
              >
                {text(note === '' ? 'noteAdd' : 'noteEdit')}
              </Button>
            </>
          )}
          {canSwap(mouth, n) && (
            <Button size="sm" className="rounded-pill" onClick={rec.swap}>
              {text(isMilk(n) ? 'swapErupted' : 'swapStill', { number: String(other) })}
            </Button>
          )}
        </div>
      )}
      {writes && open === 'note' && <NoteField n={n} rec={rec} text={text} old={note} />}
      {writes && open === 'diagnosis' && (
        <DiagnosisField key={n} n={n} rec={rec} text={text} view={view} held={diagnoses} />
      )}
    </section>
  );
}
