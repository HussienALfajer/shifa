// «موافقة جديدة» (slice B-02-10; spec B-02c criterion 5; design/screens/dental-plans/consent-new,
// consent-no-text): of which planned treatments, on which text, and how it is signed: on this device, on
// paper, or not at all. One consent covers treatments of one kind.
import { CONSENT_RULES } from '@shifa/contracts';
import { Button, Callout, Checkbox, Radio, RadioGroup, Textarea } from '@shifa/ui';
import { useState } from 'react';
import { Ask, Line } from '../plans/ask.tsx';
import { type Said, SaidCallout } from '../plans/said.tsx';
import {
  type Consent,
  type ConsentNeed,
  currentOf,
  type PatientConsents,
  type StartConsent,
  useConsentTexts,
} from './data.ts';
import { handOverSaid } from './draft-dialog.tsx';
import type { ConsentsOf, ConsentWords } from './place.ts';
import { type ConsentKind, KINDS } from './text.ts';
import { useConsentWrite } from './use-consent-write.ts';
import { useHandOver } from './use-hand-over.ts';
import { needStanding, treatmentsWords, treatmentWords } from './words.ts';

export const needKey = ({ planItemId, recordIds }: ConsentNeed): string =>
  planItemId ?? recordIds.join();

type Instead = 'general' | 'paper' | 'write';

export function NewDialog({
  all,
  picked: first,
  of: { tenantId, patient, isMinor },
  words: { text, plans },
  online,
  onStarted,
  onPaper,
  onRefuse,
  onWrite,
  onStale,
  onClose,
}: {
  all: PatientConsents;
  /** `needKey` of what it was opened for. */
  picked: readonly string[];
  of: ConsentsOf;
  words: ConsentWords;
  online: boolean;
  /** Begun, and the device stays here: `why` it does. */
  onStarted: (consent: Consent, why: Said) => void;
  /** Begun, to be signed by hand. */
  onPaper: (consent: Consent) => void;
  onRefuse: (start: StartConsent, names: string) => void;
  /** «نصوص الموافقات», at this kind. */
  onWrite: (kind: ConsentKind) => void;
  onStale: (said: Said) => void;
  onClose: () => void;
}) {
  const { busy, said, setSaid, write } = useConsentWrite(text, onStale);
  const hands = useHandOver();
  const texts = useConsentTexts(tenantId, true).data?.kinds;
  const [picked, setPicked] = useState(first);
  const [instead, setInstead] = useState<Instead | null>(null);
  const [line, setLine] = useState('');

  const chosen = all.needs.filter((n) => picked.includes(needKey(n)));
  const kinds = KINDS.filter((k) => chosen.some((n) => n.kind === k));
  const [kind] = kinds;
  const isSeveral = kinds.length > 1;
  const word = (k: ConsentKind) => plans.text(`consent_${k}`);
  const isMissing = !isSeveral && kind !== undefined && !all.kinds.includes(kind);
  const names = treatmentsWords(plans, chosen);
  const isBusy = busy !== null || hands.busy;
  const isStartable = online && !isBusy && chosen.length > 0 && !isSeveral;
  /** The clinic's own paper has no line of ours. */
  const isOwnPaper = isMissing && instead === 'paper';
  const hasWay = !isMissing || instead === 'general' || instead === 'paper';

  /** `refused`: a refusal needs no text at all. */
  const startOf = (refused: boolean): StartConsent => ({
    planItemIds: chosen.flatMap((n) => (n.planItemId === null ? [] : [n.planItemId])),
    recordIds: chosen.flatMap((n) => (n.planItemId === null ? n.recordIds : [])),
    kind: isMissing && instead === 'general' ? 'general' : (kind ?? 'general'),
    line: line.trim() === '' || isOwnPaper ? null : line.trim(),
    ownPaper: isMissing && (instead === 'paper' || (refused && instead !== 'general')),
  });
  const begin = async (): Promise<Consent | null> => {
    const start = startOf(false);
    const begun = await write('start', start, (api, commandId) =>
      api.POST('/clinical/patients/{id}/consents', {
        params: { path: { id: patient.id } },
        body: { ...start, commandId },
      }),
    );
    return begun?.value ?? null;
  };
  const give = async () => {
    setSaid(null);
    // Before anything is written: what waits here would only leave a draft behind.
    const waits = await hands.waits();
    if (waits !== null) {
      setSaid(handOverSaid(text, waits));
      return;
    }
    const consent = await begin();
    if (consent === null) return;
    const why = handOverSaid(text, await hands.handOver(consent, { isChecked: true }));
    if (why !== null) onStarted(consent, why);
  };
  const toPaper = async () => {
    const consent = await begin();
    if (consent !== null) onPaper(consent);
  };
  const textLine = (): string | null => {
    if (kind === undefined || isMissing || isSeveral || texts === undefined) return null;
    const of = texts.find((t) => t.kind === kind);
    const own = currentOf(of);
    if (own) return text('newClinicText', { kind: word(kind), version: String(own.version) });
    return of?.shifa ? text('newShifaText', { kind: word(kind) }) : null;
  };
  const generalLine = (): string | undefined => {
    const of = texts?.find((t) => t.kind === 'general');
    const own = currentOf(of);
    if (own) return text('newGeneralClinic', { version: String(own.version) });
    return of?.shifa ? text('newGeneralShifa') : undefined;
  };
  const which = textLine();
  const handsWord = text(isMinor ? 'handOverMinor' : 'handOver');
  const okWord = (): string => {
    if (chosen.length === 0) return text('pickFirst');
    if (!isMissing) return handsWord;
    if (instead === null) return text('pickInstead');
    if (instead === 'paper') return text('attachSigned');
    return instead === 'write' ? text('openTexts') : handsWord;
  };
  const isNothing = all.needs.length === 0;
  const act = () => {
    if (isMissing && instead === 'write') onWrite(kind);
    else if (isMissing && instead === 'paper') void toPaper();
    else void give();
  };
  return (
    <Ask
      title={text('newTitle')}
      about={text('newText')}
      wide
      startsOn="close"
      ok={isNothing ? undefined : okWord()}
      no={isNothing ? text('close') : undefined}
      off={!isStartable || (isMissing && instead === null)}
      busy={isBusy}
      onOk={act}
      onClose={onClose}
      text={text}
    >
      <div role="group" aria-label={text('newWhatGroup')} className="flex min-w-0 flex-col">
        <h3 className="m-0 text-body leading-heading font-semibold">{text('newWhat')}</h3>
        {all.needs.map((n) => {
          const key = needKey(n);
          return (
            <Checkbox
              key={key}
              checked={picked.includes(key)}
              description={text('newKindAndState', {
                kind: word(n.kind),
                state: needStanding(
                  text,
                  n,
                  all.consents.find((c) => c.id === n.consentId),
                ).words,
              })}
              disabled={isBusy}
              onCheckedChange={(on) => {
                setSaid(null);
                setInstead(null);
                setPicked(on ? [...picked, key] : picked.filter((p) => p !== key));
              }}
            >
              {treatmentWords(plans, n)}
            </Checkbox>
          );
        })}
        {isNothing && (
          <p className="m-0 text-body leading-body text-text-muted">{text('newNothing')}</p>
        )}
      </div>
      {isSeveral && (
        <Callout tone="warning" title={text('newSeveralTitle')}>
          {text('newSeveralText', { kinds: kinds.map((k) => `«${word(k)}»`).join(' و') })}
        </Callout>
      )}
      {isMissing && (
        <>
          <Callout tone="warning" title={text('newNoTextTitle', { kind: word(kind) })}>
            {text('newNoTextText')}
          </Callout>
          <RadioGroup
            label={text('newInstead')}
            value={instead}
            onValueChange={(next) => {
              setSaid(null);
              setInstead(next as Instead);
            }}
          >
            {all.kinds.includes('general') && (
              <Radio value="general" description={generalLine()}>
                {text('newGeneral')}
              </Radio>
            )}
            <Radio value="paper" description={text('newOwnPaperText')}>
              {text('newOwnPaper')}
            </Radio>
            {all.mayWriteTexts && (
              <Radio value="write" description={text('newWriteText')}>
                {text('newWrite')}
              </Radio>
            )}
          </RadioGroup>
        </>
      )}
      {!isNothing && !isOwnPaper && (
        <Textarea
          label={text('newLine')}
          hint={text('newLineHint')}
          maxLength={CONSENT_RULES.lineMax}
          value={line}
          onValueChange={(next) => {
            setSaid(null);
            setLine(next);
          }}
        />
      )}
      {which !== null && <Line icon="file-text">{which}</Line>}
      {!online && (
        <Callout tone="warning" icon="wifi-slash" title={text('listOldTitle')}>
          {text('listOldText')}
        </Callout>
      )}
      {said !== null && <SaidCallout said={said} />}
      {!isNothing && (
        <div className="flex flex-wrap gap-2">
          {!(isMissing && instead !== 'general') && (
            <Button
              size="sm"
              startIcon="printer"
              disabled={!isStartable || !hasWay}
              onClick={() => void toPaper()}
            >
              {text('printToSign')}
            </Button>
          )}
          <Button
            size="sm"
            disabled={!isStartable}
            onClick={() => {
              onRefuse(startOf(true), names);
            }}
          >
            {text(isMinor ? 'refusesMinor' : 'refuses')}
          </Button>
        </div>
      )}
    </Ask>
  );
}
