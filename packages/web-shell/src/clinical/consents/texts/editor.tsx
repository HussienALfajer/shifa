// Writing the clinic's own text of a consent (slice B-02-10; spec B-02c criterion 3; design/screens/dental-plans/
// texts-edit): every part before it is kept, seen as the patient reads it, and always a new version. What
// was signed stays on its own.
import type { Schemas } from '@shifa/api-client-ts';
import { CONSENT_RULES } from '@shifa/contracts';
import { Button, Callout, Input, Textarea } from '@shifa/ui';
import { useState } from 'react';
import { AskLeave, Leave } from '../../leave.tsx';
import { Ask } from '../../plans/ask.tsx';
import { type Said, SaidCallout } from '../../plans/said.tsx';
import { currentOf, type KindTexts } from '../data.ts';
import { ConsentReading } from '../reading.tsx';
import { type ConsentsText, PARTS } from '../text.ts';
import { useConsentWrite } from '../use-consent-write.ts';

type Parts = Schemas['ConsentParts'];
interface Words {
  readonly title: string;
  readonly parts: Parts;
  readonly statement: string;
}
const EMPTY: Parts = { what: '', benefits: '', risks: '', alternatives: '', without: '' };
const isFilled = ({ title, parts, statement }: Words) =>
  [title, statement, ...Object.values(parts)].every((w) => w.trim() !== '');

export function TextEditor({
  of,
  name,
  text,
  online,
  onSaved,
  onClose,
}: {
  of: KindTexts;
  /** «قلع». */
  name: string;
  text: ConsentsText;
  online: boolean;
  onSaved: (now: KindTexts, version: number) => void;
  onClose: () => void;
}) {
  const last = currentOf(of) ?? of.versions[0] ?? null;
  const next = Math.max(0, ...of.versions.map((v) => v.version)) + 1;
  const [first] = useState<Words>(() => ({
    title: last?.title ?? text('editHeadingOf', { kind: name }),
    parts: last?.parts ?? EMPTY,
    statement: last?.statement ?? text('editStatementFirst'),
  }));
  const [words, setWords] = useState(first);
  const [isLook, setLook] = useState(false);
  const [asksLeave, setAsksLeave] = useState(false);
  const [stale, setStale] = useState<Said | null>(null);
  const { busy, said, setSaid, write } = useConsentWrite(text, () => {
    // What was written stays here, to be taken over to the other version by hand.
    setStale({ tone: 'warning', words: text('editStale') });
  });
  const isDirty = JSON.stringify(words) !== JSON.stringify(first);
  const change = (to: Partial<Words>) => {
    setSaid(null);
    setWords({ ...words, ...to });
  };
  const save = async () => {
    const { title, parts, statement } = words;
    const body = { expectVersion: of.revision, title, parts, statement };
    const saved = await write('text', body, (api, commandId) =>
      api.PUT('/clinical/consent-texts/{kind}', {
        params: { path: { kind: of.kind } },
        body: { ...body, commandId },
      }),
    );
    if (saved) onSaved(saved.value, next);
  };
  const close = () => {
    if (isDirty) setAsksLeave(true);
    else onClose();
  };
  const told = stale ?? said;
  return (
    <Ask
      title={text('editTitle', { kind: name })}
      about={next > 1 ? text('editNext', { version: String(next) }) : text('editFirst')}
      wide
      ok={next > 1 ? text('editSaveNext', { version: String(next) }) : text('editSaveFirst')}
      off={!isFilled(words) || !online || stale !== null}
      busy={busy !== null}
      onOk={() => void save()}
      onClose={close}
      text={text}
    >
      <Callout tone="warning" title={text('editWarnTitle')}>
        {text('editWarnText')}
      </Callout>
      {isLook ? (
        <div className="rounded-surface border border-border-default p-4">
          <ConsentReading
            words={{
              title: words.title,
              parts: Object.fromEntries(
                PARTS.map(([part]) => [
                  part,
                  words.parts[part].trim() === '' ? text('editEmptyPart') : words.parts[part],
                ]),
              ) as unknown as Parts,
            }}
            text={text}
          />
          <p className="mt-4 mb-0 text-heading-sm leading-reading font-semibold">
            {words.statement}
          </p>
        </div>
      ) : (
        <>
          <Input
            label={text('editHeading')}
            required
            maxLength={CONSENT_RULES.titleMax}
            value={words.title}
            onValueChange={(title) => {
              change({ title });
            }}
          />
          {PARTS.map(([part, title]) => (
            <Textarea
              key={part}
              label={text(title)}
              required
              maxLength={CONSENT_RULES.partMax}
              hint={part === 'risks' ? text('editRisksHint') : undefined}
              value={words.parts[part]}
              onValueChange={(value) => {
                change({ parts: { ...words.parts, [part]: value } });
              }}
            />
          ))}
          <Textarea
            label={text('editStatement')}
            required
            maxLength={CONSENT_RULES.statementMax}
            value={words.statement}
            onValueChange={(statement) => {
              change({ statement });
            }}
          />
        </>
      )}
      <div>
        <Button
          size="sm"
          startIcon={isLook ? 'pencil' : 'eye'}
          onClick={() => {
            setLook(!isLook);
          }}
        >
          {text(isLook ? 'editWriteOn' : 'editLook')}
        </Button>
      </div>
      {!isFilled(words) && (
        <p className="m-0 text-caption leading-body text-text-muted">{text('editMissing')}</p>
      )}
      {!online && (
        <p role="status" className="m-0 text-caption leading-body text-status-warning-fg">
          {text('textsOffline')}
        </p>
      )}
      {told !== null && <SaidCallout said={told} />}
      <Leave dirty={isDirty} />
      <AskLeave
        open={asksLeave}
        onStay={() => {
          setAsksLeave(false);
        }}
        onGo={onClose}
      />
    </Ask>
  );
}
