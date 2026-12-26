// The four questions of «حساب المريض» (slice A-11b-06; `A11bAccount`; spec A-11b criteria 10 to 12, 65,
// 66): the adult's consent, asked of them alone and read out to them; closing the file and keeping
// the appointments; ending the link with a reason the other account is not told; and linking after
// the failed tries, once the identity was seen. Nothing is ticked for anybody.
import { Callout, Checkbox, Radio, RadioGroup } from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import type { PatientChart } from '../../patients/data.ts';
import { ageOf } from '../../patients/format.ts';
import { AskDialog } from '../ask-dialog.tsx';
import { latin, useClinicAppText } from '../text.ts';
import type {
  AccountRefusal,
  AccountWrites,
  AppLink,
  AppLinkAttempt,
  EndReason,
  PersonRelation,
} from './data.ts';
import { holderOf, OtherPhone } from './link-row.tsx';

const REFUSED = {
  changed: 'changedText',
  gone: 'attemptGone',
  minor: 'minorNoConsent',
  phone: 'otherPhoneNoConsent',
  lost: 'lost',
  refused: 'refused',
} as const satisfies Record<AccountRefusal, string>;

interface AskProps {
  chart: PatientChart;
  writes: AccountWrites;
  onClose: () => void;
  /** Carried out; or, with a reason, not: the card behind shows what stands now. */
  onDone: () => void;
  onChanged: (why: AccountRefusal) => void;
}

/** A lost answer stays in the dialog, to be sent again; anything else closes it over what stands. */
function useAsk({ onDone, onChanged }: Pick<AskProps, 'onDone' | 'onChanged'>) {
  const text = useClinicAppText();
  const [problem, setProblem] = useState<AccountRefusal | null>(null);
  return {
    problem: problem === null ? null : text(REFUSED[problem]),
    run: async (write: () => Promise<AccountRefusal | null>) => {
      setProblem(null);
      const why = await write();
      if (why === null) onDone();
      else if (why === 'lost' || why === 'refused') setProblem(why);
      else onChanged(why);
    },
  };
}

const Muted = ({ children }: { children: ReactNode }) => (
  <p className="m-0 text-caption leading-body text-text-muted">{children}</p>
);

export function ConsentDialog({ link, ...ask }: AskProps & { link: AppLink }) {
  const { chart, writes, onClose } = ask;
  const text = useClinicAppText();
  const { problem, run } = useAsk(ask);
  const [present, setPresent] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const { sex } = chart;
  const holder = holderOf(text, link);
  const both = present && agreed;
  return (
    <AskDialog
      title={text('consentTitle', { patient: chart.displayName })}
      description={text('consentText', { sex, holder })}
      send={text('consentSend')}
      busy={writes.busy}
      disabled={!both || link.otherPhone}
      problem={problem}
      onSend={() => void run(() => writes.consent(link))}
      onClose={onClose}
    >
      {link.otherPhone ? (
        <OtherPhone chart={chart} link={link} />
      ) : (
        <>
          <Callout tone="info" title={text('consentReadTitle', { sex })}>
            {text('consentRead', { holder })}
          </Callout>
          <div className="flex flex-col gap-1">
            <Checkbox checked={present} disabled={writes.busy} onCheckedChange={setPresent}>
              {text('consentPresent', { sex })}
            </Checkbox>
            <Checkbox checked={agreed} disabled={writes.busy} onCheckedChange={setAgreed}>
              {text('consentAgreed', { sex })}
            </Checkbox>
          </div>
          {!both && <Muted>{text('consentBoth')}</Muted>}
        </>
      )}
    </AskDialog>
  );
}

export function StopDialog({ link, ...ask }: AskProps & { link: AppLink }) {
  const { chart, writes, onClose } = ask;
  const text = useClinicAppText();
  const { problem, run } = useAsk(ask);
  return (
    <AskDialog
      title={text('stopTitle', { patient: chart.givenName, holder: holderOf(text, link) })}
      description={text('stopText')}
      send={text('stopSend')}
      danger
      busy={writes.busy}
      problem={problem}
      onSend={() => void run(() => writes.stopFile(link))}
      onClose={onClose}
    >
      <p className="m-0">{text('stopBody')}</p>
    </AskDialog>
  );
}

const REASONS = [
  ['patient_asked', 'endAsked'],
  ['phone_not_theirs', 'endPhone'],
  ['by_mistake', 'endMistake'],
] as const satisfies readonly (readonly [EndReason, string])[];

export function EndDialog({ link, ...ask }: AskProps & { link: AppLink }) {
  const { chart, writes, onClose } = ask;
  const text = useClinicAppText();
  const { problem, run } = useAsk(ask);
  const [reason, setReason] = useState<EndReason | null>(null);
  return (
    <AskDialog
      title={text('endTitle', { holder: holderOf(text, link) })}
      description={text('endText', { patient: chart.givenName })}
      send={text('endSend')}
      danger
      busy={writes.busy}
      disabled={reason === null}
      problem={problem}
      onSend={() => {
        if (reason !== null) void run(() => writes.end(link, reason));
      }}
      onClose={onClose}
    >
      <RadioGroup
        label={text('endReason')}
        value={reason}
        disabled={writes.busy}
        onValueChange={(value) => {
          setReason(REASONS.find(([key]) => key === value)?.[0] ?? null);
        }}
      >
        {REASONS.map(([key, word]) => (
          <Radio key={key} value={key}>
            {text(word, { sex: chart.sex })}
          </Radio>
        ))}
      </RadioGroup>
      <Muted>{text(link.allowed.includes('stop_file') ? 'endNote' : 'endNoteOwn')}</Muted>
    </AskDialog>
  );
}

const RELATIONS = [
  ['self', 'linkSelf'],
  ['child', 'linkChild'],
  ['parent', 'linkParent'],
  ['spouse', 'linkSpouse'],
  ['sibling', 'linkSibling'],
  ['other', 'linkOther'],
] as const satisfies readonly (readonly [PersonRelation, string])[];
/** Nobody asks reception whether a child is married or has children. */
const ADULT_YEARS = 18;
const OF_ADULTS: readonly PersonRelation[] = ['parent', 'spouse'];

export function LinkDialog({ attempt, ...ask }: AskProps & { attempt: AppLinkAttempt }) {
  const { chart, writes, onClose } = ask;
  const text = useClinicAppText();
  const { problem, run } = useAsk(ask);
  const [relation, setRelation] = useState<PersonRelation | null>(null);
  const [seen, setSeen] = useState(false);
  const age = ageOf(chart.birthDate);
  const adult = age.unit === 'years' && age.value >= ADULT_YEARS;
  const patient = chart.givenName;
  return (
    <AskDialog
      title={text('linkTitle', { patient })}
      description={text('accountPhoneTail', { tail: latin(attempt.phoneTail) })}
      send={text('linkSend')}
      busy={writes.busy}
      disabled={relation === null || !seen}
      problem={problem}
      onSend={() => {
        if (relation !== null && seen) void run(() => writes.link(attempt, relation));
      }}
      onClose={onClose}
    >
      <RadioGroup
        label={text('linkWho', { patient })}
        value={relation}
        disabled={writes.busy}
        onValueChange={(value) => {
          setRelation(RELATIONS.find(([key]) => key === value)?.[0] ?? null);
        }}
      >
        {RELATIONS.filter(([key]) => adult || !OF_ADULTS.includes(key)).map(([key, word]) => (
          <Radio key={key} value={key}>
            {text(word, { sex: chart.sex })}
          </Radio>
        ))}
      </RadioGroup>
      <Checkbox checked={seen} disabled={writes.busy} onCheckedChange={setSeen}>
        {text('linkSeen')}
      </Checkbox>
      <Muted>{text('linkAfter')}</Muted>
    </AskDialog>
  );
}
