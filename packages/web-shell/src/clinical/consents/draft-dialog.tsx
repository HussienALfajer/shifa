// A consent that was begun and not signed (slice B-02-10): its text and its treatments are those of the
// day it was begun; what can be done with it is what the server allows.
import { Button, Callout } from '@shifa/ui';
import { useState } from 'react';
import { dayIn, fullDate } from '../../appointments/time.ts';
import { Ask, Line } from '../plans/ask.tsx';
import { type Said, SaidCallout } from '../plans/said.tsx';
import { listed } from '../teeth/text.ts';
import type { Consent } from './data.ts';
import type { ConsentsOf, ConsentWords } from './place.ts';
import type { ConsentsText } from './text.ts';
import { TextReading } from './texts/versions.tsx';
import { notDoneSaid } from './use-consent-write.ts';
import { type HandOver, useHandOver } from './use-hand-over.ts';
import { treatmentsWords } from './words.ts';

/** Why the device stays with the member; null: it is with the patient. */
export function handOverSaid(text: ConsentsText, end: HandOver): Said | null {
  if (end.kind === 'handed') return null;
  if (end.kind === 'waits')
    return {
      ...{ tone: 'warning', title: text('waitsTitle') },
      words: text('waitsText', { what: listed(end.what.map((w) => text(w))) }),
    };
  return notDoneSaid(text, end);
}

export type DraftAct = 'print' | 'attach_paper' | 'refuse' | 'cancel';

export function DraftDialog({
  consent,
  first = null,
  of: { zone, isMinor },
  words: { text, plans },
  online,
  onAct,
  onStale,
  onClose,
}: {
  consent: Consent;
  /** Why the device was not handed over a moment ago. */
  first?: Said | null;
  of: ConsentsOf;
  words: ConsentWords;
  online: boolean;
  onAct: (act: DraftAct) => void;
  onStale: (said: Said) => void;
  onClose: () => void;
}) {
  const { busy, handOver } = useHandOver();
  const [said, setSaid] = useState(first);
  const [reads, setReads] = useState(false);
  const may = (act: Consent['allowed'][number]) => consent.allowed.includes(act);
  const hands = may('hand_over');
  const give = async () => {
    setSaid(null);
    const end = await handOver(consent);
    const why = handOverSaid(text, end);
    if (why === null) return;
    if (end.kind === 'refused' && end.code === 'stale') onStale(why);
    else setSaid(why);
  };
  const acts = [
    ['print', 'printToSign', 'printer'],
    ['attach_paper', 'attachSigned', 'upload'],
    ['refuse', isMinor ? 'refusesMinor' : 'refuses', null],
  ] as const;
  // On the clinic's own paper there is nothing to read here: its photo is what is waited for.
  const main = hands ? null : may('attach_paper') ? 'attach_paper' : null;
  if (reads && consent.text !== null)
    return (
      <TextReading
        title={consent.text.title}
        about={treatmentsWords(plans, consent.items)}
        words={consent.text}
        text={text}
        onClose={() => {
          setReads(false);
        }}
      />
    );
  return (
    <Ask
      title={text('draftTitle')}
      about={treatmentsWords(plans, consent.items)}
      wide
      ok={
        hands
          ? text(isMinor ? 'handOverMinor' : 'handOver')
          : main === null
            ? undefined
            : text('attachSigned')
      }
      off={!online}
      busy={busy}
      onOk={() => {
        if (hands) void give();
        else if (main !== null) onAct(main);
      }}
      no={text('close')}
      onClose={onClose}
      text={text}
    >
      <Line icon="clock">
        {text(consent.text === null ? 'draftOwnPaper' : 'draftText', {
          date: fullDate(dayIn(consent.startedAt, zone)),
        })}
      </Line>
      {consent.line !== null && (
        <p className="m-0 text-body leading-body">{text('draftLine', { line: consent.line })}</p>
      )}
      <div className="flex flex-wrap gap-2">
        {consent.text !== null && (
          <Button
            size="sm"
            startIcon="file-text"
            onClick={() => {
              setReads(true);
            }}
          >
            {text('draftRead')}
          </Button>
        )}
        {acts
          .filter(([act]) => may(act) && act !== main)
          .map(([act, word, icon]) => (
            <Button
              key={act}
              size="sm"
              disabled={!online || busy}
              {...(icon === null ? {} : { startIcon: icon })}
              onClick={() => {
                onAct(act);
              }}
            >
              {text(word)}
            </Button>
          ))}
      </div>
      {may('cancel') && (
        <Button
          size="sm"
          variant="ghost"
          className="self-start"
          disabled={!online || busy}
          onClick={() => {
            onAct('cancel');
          }}
        >
          {text('draftCancel')}
        </Button>
      )}
      {!online && <Callout tone="warning">{text('listOldText')}</Callout>}
      {said !== null && <SaidCallout said={said} />}
    </Ask>
  );
}
