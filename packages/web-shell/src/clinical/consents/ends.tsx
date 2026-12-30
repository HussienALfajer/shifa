// The refusal, the withdrawal and the cancelling of a consent (slice B-02-10; spec B-02c criterion 10 and
// «The wrong patient signed»; design/screens/dental-plans/consent-refused, consent-withdraw,
// consent-cancel). What was signed stays as it was; these are written beside it.
import { CONSENT_RULES } from '@shifa/contracts';
import { Checkbox, DatePicker, SignPad, type SignPadStroke, Textarea } from '@shifa/ui';
import { useState } from 'react';
import { todayIn } from '../../appointments/time.ts';
import { Ask, Line } from '../plans/ask.tsx';
import { isInked, strokesOf } from '../plans/ink.ts';
import { type Said, SaidCallout } from '../plans/said.tsx';
import type { Consent, StartConsent } from './data.ts';
import type { ConsentsOf, ConsentWords } from './place.ts';
import { missingOf, NOBODY, type Signer, SignerFields, type SignsAs, signerOf } from './signer.tsx';
import { useConsentWrite } from './use-consent-write.ts';
import { treatmentsWords } from './words.ts';

export interface EndProps {
  of: ConsentsOf;
  words: ConsentWords;
  online: boolean;
  onDone: (consent: Consent) => void;
  onStale: (said: Said) => void;
  onClose: () => void;
}
/** What is refused: a consent that was begun, or one that is begun with its refusal. */
export type Refused =
  | { readonly consent: Consent }
  | { readonly start: StartConsent; readonly names: string };

export function RefuseDialog({
  refused,
  onStarted,
  of: { patient, zone, isMinor },
  words: { text, plans },
  online,
  onDone,
  onStale,
  onClose,
}: EndProps & {
  refused: Refused;
  /** It was begun, whatever becomes of the refusal. */
  onStarted: (consent: Consent) => void;
}) {
  const { busy, said, setSaid, write } = useConsentWrite(text, onStale);
  const [reason, setReason] = useState('');
  const [signs, setSigns] = useState(false);
  const [cannot, setCannot] = useState(false);
  const [asksGuardian, setAsksGuardian] = useState(isMinor);
  const [signer, setSigner] = useState<Signer>(() => ({
    ...NOBODY,
    name: isMinor ? '' : patient.displayName,
  }));
  const [ink, setInk] = useState<readonly SignPadStroke[]>([]);
  const as: SignsAs = asksGuardian ? 'guardian' : cannot ? 'other' : 'patient';
  const names = 'names' in refused ? refused.names : treatmentsWords(plans, refused.consent.items);
  const missing = signs ? missingOf(signer, as, isInked(ink)) : null;

  const save = async () => {
    let consent: Consent;
    if ('consent' in refused) ({ consent } = refused);
    else {
      const { start } = refused;
      const begun = await write('start', start, (api, commandId) =>
        api.POST('/clinical/patients/{id}/consents', {
          params: { path: { id: patient.id } },
          body: { ...start, commandId },
        }),
      );
      if (begun === null) return;
      consent = begun.value;
      onStarted(consent);
    }
    const body = {
      ...{ expectVersion: consent.version, on: todayIn(zone) },
      reason: reason.trim() === '' ? null : reason.trim(),
      signature: signs ? strokesOf(ink) : null,
      signer: signs ? signerOf(signer, as) : null,
    };
    const end = await write(
      'refuse',
      [consent.id, body],
      (api, commandId) =>
        api.POST('/clinical/consents/{id}/refuse', {
          params: { path: { id: consent.id } },
          body: { ...body, commandId },
        }),
      (reasons) => {
        // An age that is not known for sure: a parent or guardian signs until it is.
        if (!reasons.includes('guardian_needed') || asksGuardian) return;
        setAsksGuardian(true);
        setInk([]);
        setSigner(NOBODY);
      },
    );
    if (end !== null) onDone(end.value);
  };
  return (
    <Ask
      title={text(isMinor ? 'refuseTitleMinor' : 'refuseTitle')}
      about={`${names}.`}
      startsOn="close"
      ok={text('refuseSave')}
      off={!online || missing !== null}
      busy={busy !== null}
      onOk={() => void save()}
      onClose={onClose}
      text={text}
    >
      <Textarea
        label={text(isMinor ? 'refuseSaidMinor' : 'refuseSaid')}
        hint={text('optional')}
        maxLength={CONSENT_RULES.reasonMax}
        value={reason}
        onValueChange={setReason}
      />
      <Checkbox checked={signs} onCheckedChange={setSigns}>
        {text(isMinor ? 'refuseSignsMinor' : 'refuseSigns')}
      </Checkbox>
      {signs && (
        <>
          {!asksGuardian && (
            <Checkbox
              checked={cannot}
              onCheckedChange={(on) => {
                setCannot(on);
                setInk([]);
                setSigner({ ...NOBODY, name: on ? '' : patient.displayName });
              }}
            >
              {text('signerOther')}
            </Checkbox>
          )}
          <SignerFields
            as={as}
            signer={signer}
            onChange={setSigner}
            labels={{
              name: text('signerName'),
              relation: text('signerKin'),
              whyNot: text('signerWhy'),
            }}
            text={text}
          />
          <SignPad
            label={text('signHere')}
            value={ink}
            onValueChange={(next) => {
              setSaid(null);
              setInk(next);
            }}
          />
          {ink.length > 0 && !isInked(ink) ? (
            <p role="status" className="m-0 text-caption leading-body text-status-danger-fg">
              {text('signShort')}
            </p>
          ) : (
            missing !== null && <Line icon="info">{text(missing)}</Line>
          )}
        </>
      )}
      {said !== null && <SaidCallout said={said} />}
    </Ask>
  );
}

export function WithdrawDialog({
  consent,
  of: { zone },
  words: { text, plans },
  online,
  onDone,
  onStale,
  onClose,
}: EndProps & { consent: Consent }) {
  const { busy, said, write } = useConsentWrite(text, onStale);
  const [day, setDay] = useState<string | null>(() => todayIn(zone));
  const [reason, setReason] = useState('');
  const save = async () => {
    if (day === null) return;
    const body = {
      ...{ expectVersion: consent.version, on: day },
      reason: reason.trim() === '' ? null : reason.trim(),
    };
    const end = await write('withdraw', [consent.id, body], (api, commandId) =>
      api.POST('/clinical/consents/{id}/withdraw', {
        params: { path: { id: consent.id } },
        body: { ...body, commandId },
      }),
    );
    if (end !== null) onDone(end.value);
  };
  return (
    <Ask
      title={text('withdrawTitle')}
      about={text('withdrawText', {
        what: treatmentsWords(plans, consent.items),
        number: consent.number ?? '',
      })}
      ok={text('withdrawSave')}
      danger
      off={!online || day === null}
      busy={busy !== null}
      onOk={() => void save()}
      no={text('back')}
      onClose={onClose}
      text={text}
    >
      <DatePicker
        label={text('withdrawDay')}
        required
        min={consent.signedOn ?? undefined}
        max={todayIn(zone)}
        value={day}
        onValueChange={setDay}
      />
      <Textarea
        label={text('why')}
        maxLength={CONSENT_RULES.reasonMax}
        value={reason}
        onValueChange={setReason}
      />
      {said !== null && <SaidCallout said={said} />}
    </Ask>
  );
}

export function CancelConsentDialog({
  consent,
  words: { text },
  online,
  onDone,
  onStale,
  onClose,
}: EndProps & { consent: Consent }) {
  const { busy, said, write } = useConsentWrite(text, onStale);
  const [reason, setReason] = useState('');
  const isDraft = consent.state === 'draft' || consent.state === 'with_patient';
  const save = async () => {
    const body = { expectVersion: consent.version, reason: reason.trim() };
    const end = await write('cancel', [consent.id, body], (api, commandId) =>
      api.POST('/clinical/consents/{id}/cancel', {
        params: { path: { id: consent.id } },
        body: { ...body, commandId },
      }),
    );
    if (end !== null) onDone(end.value);
  };
  return (
    <Ask
      title={text('cancelTitle')}
      about={text(isDraft ? 'cancelDraftText' : 'cancelText')}
      ok={text('cancelSave')}
      danger
      off={!online || reason.trim() === ''}
      busy={busy !== null}
      onOk={() => void save()}
      no={text('back')}
      onClose={onClose}
      text={text}
    >
      <Textarea
        label={text('why')}
        required
        maxLength={CONSENT_RULES.reasonMax}
        value={reason}
        onValueChange={setReason}
      />
      {said !== null && <SaidCallout said={said} />}
    </Ask>
  );
}
