// «تاريخ السن» (slice B-01-07; spec B-01b criterion 3; design/screens/dental-chart/tooth-history): what
// happened to a tooth and to the milk tooth of its place, the newest day first: what was found, planned
// and done, by whom, what was a mistake, and the photos of that day. On an old day, until that day.
import {
  type HistoryEntry,
  historyOf,
  isMilk,
  type Mouth,
  type NoteValues,
  sharesPlace,
  type ToothValues,
} from '@shifa/dental-chart';
import { toothName } from '@shifa/mouth';
import { Button, cn, Drawer, DrawerContent } from '@shifa/ui';
import type { ReactNode } from 'react';
import { fullDate } from '../../appointments/time.ts';
import { useBelowDesktop } from '../../auth/media.ts';
import { useConsentsHere } from '../consents/consents.tsx';
import { KeptWithout } from '../consents/marks.tsx';
import { useConsentsText } from '../consents/text.ts';
import type { Attachment } from '../files/data.ts';
import { usePlansText } from '../plans/words.ts';
import { FILE_WORD, useClinicalText } from '../text.ts';
import { Film, type PhotosOf, useFilmViewer } from './film.tsx';
import type { TeethView } from './teeth-view.ts';
import { type DentalText, listed, nameOf, saidWords, sayOf, surfacesWords } from './text.ts';

/** The photos that show a tooth, or the milk tooth of its place, taken until `day`. */
export const photosOf = (photos: readonly Attachment[], n: number, day: string | null) =>
  photos.filter(
    (p) =>
      (p.teeth.includes(n) || p.teeth.includes(sharesPlace(n) ?? n)) &&
      (day === null || p.paperDate <= day),
  );

const EDGE = {
  found: 'border-s-clinical-finding',
  plan: 'border-s-clinical-planned',
  there: 'border-s-clinical-existing',
  done: 'border-s-clinical-existing',
  wrong: 'border-s-border-strong',
  words: 'border-s-border-strong',
  photo: 'border-s-border-strong',
  consent: 'border-s-border-strong',
} as const;

/** The consents that name a tooth and were answered until `day`. */
const consentsOf = (view: TeethView, n: number, day: string | null) =>
  (view.read?.consents ?? []).filter(
    (c): c is typeof c & { on: string } =>
      c.teeth.includes(n) && c.on !== null && (day === null || c.on <= day),
  );

function Event({
  tone,
  what,
  more = '',
  by,
  text,
  children,
}: {
  tone: keyof typeof EDGE;
  what: string;
  more?: string;
  by: string | null;
  text: DentalText;
  children?: ReactNode;
}) {
  return (
    <li data-tone={tone} className="flex min-w-0 items-start gap-3">
      <span
        className={cn(
          'w-(--shifa-width-20) shrink-0 rounded-input border border-s-4 border-border-default px-1 py-0.5 text-center text-200 leading-body',
          EDGE[tone],
        )}
      >
        {text(`tone_${tone}`)}
      </span>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <b className="font-semibold break-words whitespace-pre-wrap">
          {tone === 'wrong' ? <s>{what}</s> : what}
        </b>
        {more !== '' && <span className="text-200 leading-body">{more}</span>}
        {by !== null && <span className="text-200 leading-body text-text-muted">{by}</span>}
        {children}
      </div>
    </li>
  );
}

function ConsentEvent({
  consent,
  online,
  text,
}: {
  consent: NonNullable<TeethView['read']>['consents'][number];
  online: boolean;
  text: DentalText;
}) {
  const place = useConsentsHere();
  const own = useConsentsText();
  const say = place?.words.text ?? own;
  const what = say('historyTitle', { what: usePlansText()(`consent_${consent.kind}`) });
  return (
    <Event
      tone="consent"
      what={what}
      more={say(`history_${consent.state}`)}
      by={consent.number}
      text={text}
    >
      {place !== null && (
        <Button
          size="sm"
          disabled={!online}
          aria-label={`${say('open')}: ${what}`}
          onClick={() => {
            place.open({ kind: 'view', id: consent.id });
          }}
        >
          {say('open')}
        </Button>
      )}
    </Event>
  );
}

function entryWords(text: DentalText, n: number, entry: HistoryEntry) {
  const { record, values, until, tone, reason } = entry;
  const on = record.tooth ?? n;
  let what: string;
  const more: string[] = [];
  if (record.subject === 'tooth') {
    const v = values as ToothValues;
    what = nameOf(text, v);
    more.push(surfacesWords(text, on, v.surfaces));
    if (tone !== 'wrong') {
      more.push(...saidWords(text, v));
      if (tone === 'done') more.push(text('statusDoneHere', { date: fullDate(entry.day) }));
      if (v.status === 'existing' && tone === 'there') more.push(text('statusExisting'));
      if (v.status === 'elsewhere') more.push(text('statusElsewhere'));
      if (v.status === 'here_before') more.push(text('statusHereBefore'));
      if (v.status === 'planned' && v.referred) more.push(text('didReferred'));
    }
  } else {
    const label = text(record.subject === 'note' ? 'noteLabel' : 'diagnosisLabel');
    what = `${label} ${(values as NoteValues).text}`;
  }
  if (tone === 'wrong')
    more.push(reason === null ? text('endedNotChosen') : text('historyWrong', { reason }));
  if (until !== null) more.push(text(`until_${until.how}`, { date: fullDate(until.on) }));
  if (on !== n)
    what = text(isMilk(on) ? 'historyOnMilk' : 'historyOnPermanent', { what, number: String(on) });
  return { what, more: more.filter((w) => w !== '').join(' · ') };
}

export function History({
  n,
  mouth,
  view,
  day,
  of,
  text,
  onClose,
}: {
  n: number;
  /** Of the day that is looked at. */
  mouth: Mouth;
  view: TeethView;
  day: string | null;
  of: PhotosOf;
  text: DentalText;
  onClose: () => void;
}) {
  const words = useClinicalText();
  const isNarrow = useBelowDesktop();
  const entries = historyOf(mouth, n);
  const photos = photosOf(view.read?.photos ?? [], n, day);
  const { open, viewer } = useFilmViewer(of, photos);
  const consents = consentsOf(view, n, day);
  const days = [
    ...new Set([
      ...entries.map((e) => e.day),
      ...photos.map((p) => p.paperDate),
      ...consents.map((c) => c.on),
    ]),
  ].toSorted((a, b) => b.localeCompare(a));
  return (
    <Drawer
      side={isNarrow ? 'bottom' : 'end'}
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
    >
      <DrawerContent
        title={text('historyOf', { number: String(n) })}
        description={toothName(sayOf(text), n)}
        closeLabel={text('close')}
        data-testid="tooth-history"
      >
        {day !== null && (
          <p className="m-0 text-data leading-body text-text-muted">
            {text('historyUntil', { date: fullDate(day) })}
          </p>
        )}
        {days.length === 0 && (
          <p className="m-0 text-data leading-body text-text-muted">{text('historyNone')}</p>
        )}
        <ol className="m-0 flex list-none flex-col gap-4 p-0">
          {days.map((on) => (
            <li key={on} className="border-s-2 border-border-default ps-3">
              <h3 className="m-0 mb-2 text-body leading-heading font-semibold tabular-nums">
                {fullDate(on)}
              </h3>
              <ul className="m-0 flex list-none flex-col gap-3 p-0">
                {entries
                  .filter((e) => e.day === on)
                  .map((e) => (
                    <Event
                      key={`${e.id} ${e.tone}`}
                      tone={e.tone}
                      {...entryWords(text, n, e)}
                      by={view.facts.get(e.event.id)?.byName ?? null}
                      text={text}
                    >
                      {e.tone === 'done' && e.until === null && (
                        <KeptWithout
                          record={e.record}
                          view={view}
                          beside={view.facts.get(e.event.id)?.byName ?? null}
                        />
                      )}
                    </Event>
                  ))}
                {consents
                  .filter((c) => c.on === on)
                  .map((c) => (
                    <ConsentEvent key={c.id} consent={c} online={of.online} text={text} />
                  ))}
                {photos
                  .filter((p) => p.paperDate === on)
                  .map((p) => (
                    <Event
                      key={p.id}
                      tone="photo"
                      what={words(FILE_WORD[p.type])}
                      more={
                        p.teeth.length > 1
                          ? text('historyPhotoTeeth', { numbers: listed(p.teeth.map(String)) })
                          : ''
                      }
                      by={p.uploadedBy.name}
                      text={text}
                    >
                      <Film
                        of={of}
                        photo={p}
                        text={text}
                        onOpen={() => {
                          open(p.id);
                        }}
                      />
                    </Event>
                  ))}
              </ul>
            </li>
          ))}
        </ol>
        {viewer}
      </DrawerContent>
    </Drawer>
  );
}
