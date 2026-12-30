// The versions of a clinic's text, and reading Shifa's (slice B-02-10; spec B-02c criterion 3;
// design/screens/dental-plans/texts-versions): none is ever deleted, for patients signed on it; the text in
// use can be put away, and then a new consent has Shifa's, or none.
import type { Schemas } from '@shifa/api-client-ts';
import { Badge, Button } from '@shifa/ui';
import { useState } from 'react';
import { Ask, ROW, ROWS } from '../../plans/ask.tsx';
import { SaidCallout } from '../../plans/said.tsx';
import { dateOn } from '../../text.ts';
import { currentOf, type KindTexts } from '../data.ts';
import { ConsentReading } from '../reading.tsx';
import type { ConsentsText } from '../text.ts';
import { useConsentWrite } from '../use-consent-write.ts';

export function TextVersions({
  of,
  name,
  zone,
  text,
  writes,
  onPutAway,
  onStale,
  onClose,
}: {
  of: KindTexts;
  name: string;
  zone: string;
  text: ConsentsText;
  /** The member may write it, and the server is there. */
  writes: boolean;
  onPutAway: (now: KindTexts) => void;
  onStale: () => void;
  onClose: () => void;
}) {
  const { busy, said, write } = useConsentWrite(text, onStale);
  const [open, setOpen] = useState<number | null>(null);
  const shown = of.versions.find((v) => v.version === open);
  const putAway = async () => {
    const body = { expectVersion: of.revision };
    const done = await write('archive', body, (api, commandId) =>
      api.POST('/clinical/consent-texts/{kind}/archive', {
        params: { path: { kind: of.kind } },
        body: { ...body, commandId },
      }),
    );
    if (done) onPutAway(done.value);
  };
  if (shown !== undefined)
    return (
      <TextReading
        title={text('versionTitle', { kind: name, version: String(shown.version) })}
        words={shown}
        text={text}
        onClose={() => {
          setOpen(null);
        }}
      />
    );
  return (
    <Ask
      title={text('versionsTitle', { kind: name })}
      about={text('versionsText')}
      no={text('close')}
      busy={busy !== null}
      onClose={onClose}
      text={text}
    >
      <ul className={ROWS}>
        {of.versions.map((v) => {
          const label = text('versionOne', { version: String(v.version) });
          return (
            <li key={v.version} className={ROW}>
              <div className="flex min-w-0 flex-1 basis-(--shifa-width-24) flex-col gap-0.5">
                <b className="text-body leading-heading font-semibold">{label}</b>
                <small className="text-caption leading-body text-text-muted">
                  {text('versionBy', {
                    by: v.byName ?? text('versionByGone'),
                    date: dateOn(v.at, zone),
                    signed: text('versionSigned', { count: v.signedCount }),
                  })}
                </small>
              </div>
              {v.current && <Badge tone="success">{text('versionNow')}</Badge>}
              <Button
                size="sm"
                variant="ghost"
                aria-label={`${text('textsRead')}: ${label}`}
                onClick={() => {
                  setOpen(v.version);
                }}
              >
                {text('textsRead')}
              </Button>
            </li>
          );
        })}
      </ul>
      {writes && currentOf(of) !== null && (
        <div>
          <Button size="sm" loading={busy !== null} onClick={() => void putAway()}>
            {text('versionArchive')}
          </Button>
        </div>
      )}
      {said !== null && <SaidCallout said={said} />}
    </Ask>
  );
}

/** A text to be read, as the patient reads it. */
export function TextReading({
  title,
  about,
  words,
  line = null,
  text,
  onClose,
}: {
  title: string;
  about?: string | undefined;
  words: Pick<Schemas['ConsentWords'], 'title' | 'parts' | 'statement'>;
  /** The dentist's own, for this patient. */
  line?: { dentist: string; words: string } | null;
  text: ConsentsText;
  onClose: () => void;
}) {
  return (
    <Ask title={title} about={about} wide no={text('close')} onClose={onClose} text={text}>
      <ConsentReading words={words} line={line} text={text} />
      <p className="m-0 text-heading-sm leading-reading font-semibold">{words.statement}</p>
    </Ask>
  );
}
