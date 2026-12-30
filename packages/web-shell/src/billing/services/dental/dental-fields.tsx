// «تفاصيل الأسنان» of a treatment (slice B-02-03; design/screens/dental-plans/list): its sign on the chart, the
// teeth it suits, what it is counted by, how long it takes, the consent and the laboratory it needs. What
// the list of choices does not have, a treatment keeps as it is.
import { CONSENT_KINDS, type Per } from '@shifa/dental-plans/kinds';
import { Input, NumberInput, Select, Switch } from '@shifa/ui';
import { useMemo } from 'react';
import { PAIR } from '../../../clinical/plans/ask.tsx';
import {
  type PlansText,
  perWord,
  type ServiceDental,
  signWords,
} from '../../../clinical/plans/words.ts';
import { useDentalText } from '../../../clinical/teeth/text.ts';
import {
  type DentalInput,
  fitsKey,
  GROWN,
  isOnTeeth,
  MINUTES,
  persOf,
  SIGNS,
  TEETH,
  teethKey,
  withSign,
} from './dental-draft.ts';

const LIST = new Intl.ListFormat('ar', { type: 'unit', style: 'narrow' });
const NONE = 'none';
type Consent = NonNullable<DentalInput['consentKind']>;

const teethWord = (text: PlansText, teeth: DentalInput['teeth']): string => {
  if (teeth.length === 0) return text('teethAll');
  if (teethKey(teeth) === teethKey(GROWN)) return text('teethGrown');
  return LIST.format(teeth.map((t) => text(`teeth_${t}`)));
};
/** The choices, and what the treatment has now where they do not have it. */
const withOwn = <T,>(all: readonly T[], own: T, key: (t: T) => string): readonly T[] =>
  all.some((o) => key(o) === key(own)) ? all : [own, ...all];

export function DentalFields({
  read,
  dental,
  problems,
  onChange,
  text,
}: {
  read: ServiceDental | null;
  dental: DentalInput;
  /** Of DentalProblem, or what the server found. */
  problems: readonly string[];
  /** `isPlain`: what the patient reads was typed. */
  onChange: (next: DentalInput, isPlain: boolean) => void;
  text: PlansText;
}) {
  const teeth = useDentalText();
  const signs = useMemo(() => withOwn(SIGNS, read?.fits ?? [], fitsKey), [read]);
  const kinds = withOwn(TEETH, read?.teeth ?? [], teethKey);
  const set = (part: Partial<DentalInput>) => {
    onChange({ ...dental, ...part }, part.plain !== undefined);
  };
  const { fits, per, minutes, consentKind, lab, plain } = dental;
  const pers: readonly Per[] = withOwn(persOf(fits), per, (p) => p);
  return (
    <section aria-label={text('dentalDetails')} className="flex min-w-0 flex-col gap-4">
      <h3 className="m-0 text-body leading-heading font-semibold">{text('dentalDetails')}</h3>
      <div className={PAIR}>
        <Select
          label={text('sign')}
          hint={text('signHint')}
          items={signs.map((s) => ({
            value: fitsKey(s) || NONE,
            label: signWords(text, teeth, s),
          }))}
          value={fitsKey(fits) || NONE}
          onValueChange={(next) => {
            const sign = signs.find((s) => (fitsKey(s) || NONE) === next);
            if (sign) onChange(withSign(dental, sign), false);
          }}
        />
        {isOnTeeth(fits) && (
          <Select
            label={text('suits')}
            items={kinds.map((k) => ({
              value: teethKey(k) || NONE,
              label: teethWord(text, [...k]),
            }))}
            value={teethKey(dental.teeth) || NONE}
            onValueChange={(next) => {
              const kind = kinds.find((k) => (teethKey(k) || NONE) === next);
              if (kind) set({ teeth: [...kind] });
            }}
          />
        )}
        <Select
          label={text('countedPer')}
          items={pers.map((p) => ({ value: p, label: perWord(text, p) }))}
          value={per}
          onValueChange={(next) => {
            if (next !== null) set({ per: next as Per });
          }}
        />
        <NumberInput
          label={text('usualMinutes')}
          unit={text('minutesUnit')}
          min={MINUTES.min}
          max={MINUTES.max}
          step={MINUTES.step}
          value={minutes === 0 ? null : minutes}
          error={
            problems.includes('minutes')
              ? text('minutesWrong', { min: MINUTES.min, max: MINUTES.max })
              : undefined
          }
          onValueChange={(next) => {
            set({ minutes: next ?? 0 });
          }}
        />
        <Select
          label={text('consentNeeded')}
          items={[
            { value: NONE, label: text('consentNone') },
            ...CONSENT_KINDS.map((k) => ({ value: k, label: text(`consent_${k}`) })),
          ]}
          value={consentKind ?? NONE}
          onValueChange={(next) => {
            set({ consentKind: next === null || next === NONE ? null : (next as Consent) });
          }}
        />
        <Input
          label={text('plainName')}
          hint={text('plainHint')}
          required
          value={plain}
          error={problems.includes('plain') ? text('plainNeeded') : undefined}
          onValueChange={(next) => {
            set({ plain: next });
          }}
        />
      </div>
      <Switch
        checked={lab}
        onCheckedChange={(next) => {
          set({ lab: next });
        }}
      >
        {text('needsLab')}
      </Switch>
    </section>
  );
}
