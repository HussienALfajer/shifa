// What must be known before the teeth are written on or read (the approved drawings, one for each
// state): two records of one tooth, a merged chart, what was refused, a visit that closed before
// what was recorded came; no connection; a pack that is off; who only reads.
import { questionsOf } from '@shifa/dental-chart';
import { Button, Callout } from '@shifa/ui';
import { useState } from 'react';
import type { Visit } from '../data.ts';
import { CompareClash, CompareMerged } from './compare.tsx';
import { type DentalText, draftWords, whyWords } from './text.ts';
import type { Recording } from './use-recording.ts';
import type { TeethPage, VisitTeeth } from './use-teeth.ts';

const LIST = 'm-0 mt-1 list-disc ps-5';

/** Shown over the note too: signing waits for the choice. */
export function ClashNotices({
  visit,
  teeth,
  text,
}: {
  visit: Visit;
  teeth: VisitTeeth;
  text: DentalText;
}) {
  const { view } = teeth;
  /** The first command of the one that is compared: it stays while more joins it. */
  const [comparing, setComparing] = useState<string | null>(null);
  if (view.state.kind === 'closed') return null;
  const idOf = (c: (typeof view.clashes)[number]) => c.mine[0]?.commandId ?? '';
  const open = view.clashes.find((c) => idOf(c) === comparing);
  return (
    <>
      {view.clashes.map((clash) => {
        const names = clash.by.filter((b) => b !== null).join('، ');
        const isMouth = clash.teeth[0] === 0;
        return (
          <Callout
            key={idOf(clash)}
            data-testid="teeth-clash"
            tone="warning"
            title={
              isMouth ? text('clashMouth') : text('clashTitle', { number: clash.teeth.join('، ') })
            }
            action={
              <Button
                size="sm"
                onClick={() => {
                  setComparing(idOf(clash));
                }}
              >
                {text('compare')}
              </Button>
            }
          >
            {names === '' ? text('clashTextNoName') : text('clashText', { name: names })}
          </Callout>
        );
      })}
      {open !== undefined && (
        <CompareClash
          clash={open}
          page={teeth}
          createdAt={visit.createdAt}
          text={text}
          onClose={() => {
            setComparing(null);
          }}
        />
      )}
    </>
  );
}

/** What never came to the server, and why: shown until it was read. */
export function LostNotices({
  visit,
  teeth,
  text,
}: {
  visit: Visit;
  teeth: VisitTeeth;
  text: DentalText;
}) {
  const { view, saver, kept } = teeth;
  const [isRead, setRead] = useState(false);
  const { mouth, refusals, clashes, state } = view;
  if (state.kind === 'closed') {
    const held = saver.kept();
    const left = [...clashes.flatMap((c) => c.mine), ...(held?.queue ?? [])];
    if (left.length === 0 || isRead) return null;
    return (
      <Callout
        data-testid="teeth-closed"
        tone="danger"
        title={text(visit.state === 'signed' ? 'closedSigned' : 'closedOther')}
        action={
          <Button
            size="sm"
            onClick={() => {
              setRead(true);
              void kept.discard();
            }}
          >
            {text('refusedRead')}
          </Button>
        }
      >
        <ul className={LIST}>
          {left.map((q) => (
            <li key={q.commandId}>{draftWords(text, q.draft, mouth, q.teeth)}</li>
          ))}
        </ul>
        {text('closedText')}
      </Callout>
    );
  }
  if (refusals.length === 0) return null;
  return (
    <Callout
      data-testid="teeth-refused"
      tone="danger"
      title={text('refusedTitle')}
      action={
        <Button
          size="sm"
          onClick={() => {
            saver.acknowledge();
          }}
        >
          {text('refusedRead')}
        </Button>
      }
    >
      <ul className={LIST}>
        {refusals.map((r) => (
          <li key={r.commandId}>
            {`${draftWords(text, r.draft, mouth, r.teeth)}: ${whyWords(text, r, r.teeth)}.`}
          </li>
        ))}
      </ul>
    </Callout>
  );
}

/** A tooth on which two merged charts differ. The dentist is asked one at a time. */
export function MergedNotices({
  page,
  rec,
  text,
}: {
  page: TeethPage;
  rec: Recording;
  text: DentalText;
}) {
  const [comparing, setComparing] = useState(false);
  const { mouth } = page.view;
  const asked = mouth === null ? [] : questionsOf(mouth).filter((q) => !q.same);
  const [first] = asked;
  if (first === undefined) return null;
  const isDentist = rec.writing?.by === 'dentist';
  const titleOf = (tooth: number) =>
    tooth === 0 ? text('mergedMouth') : text('mergedTitle', { number: String(tooth) });
  if (!isDentist)
    return (
      <Callout tone="warning" title={titleOf(first.tooth)}>
        {asked.length > 1 && (
          <ul className={LIST}>
            {asked.slice(1).map((q) => (
              <li key={q.tooth}>{titleOf(q.tooth)}</li>
            ))}
          </ul>
        )}
        {text('mergedTextRead')}
      </Callout>
    );
  return (
    <>
      <Callout
        data-testid="teeth-merged"
        tone="warning"
        title={titleOf(first.tooth)}
        action={
          <Button
            size="sm"
            onClick={() => {
              setComparing(true);
            }}
          >
            {text('compare')}
          </Button>
        }
      >
        {text('mergedText')}
      </Callout>
      {comparing && (
        <CompareMerged
          question={first}
          page={page}
          rec={rec}
          text={text}
          onClose={() => {
            setComparing(false);
          }}
        />
      )}
    </>
  );
}

/** Why nothing can be written, or where what is written stays meanwhile. */
export function AccessNotice({
  access,
  isOpen,
  offline,
  text,
}: {
  access: Visit['teeth'];
  /** A draft, where somebody writes. */
  isOpen: boolean;
  /** Written without a connection; `kept`: on the device. */
  offline: { kept: boolean } | null;
  text: DentalText;
}) {
  if (access === 'off')
    return (
      <Callout tone="info" title={text('offTitle')}>
        {text('offText')}
      </Callout>
    );
  if (access === 'read' && isOpen)
    return (
      <Callout tone="info" icon="eye" title={text('readTitle')}>
        {text('readText')}
      </Callout>
    );
  if (access !== 'record' || offline === null) return null;
  return (
    <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
      {text(offline.kept ? 'offlineText' : 'offlineNotKept')}
    </Callout>
  );
}
