// The two parts of the vitals dialog that read two values together (slice A-07-12; `A07Vitals`):
// the blood pressure as one pair, and BMI from weight and height, with why it is not computed.
import { VITAL_RULES, type Vital } from '@shifa/clinical-templates/vitals';
import { DecimalField } from '@shifa/ui';
import { useClinicalText } from '../text.ts';
import {
  bmiFor,
  pressureOrder,
  rangeFor,
  UNIT,
  VITAL_WORD,
  type VitalsContext,
  type VitalsForm,
  valueOf,
} from './model.ts';
import { limitError, RangeMark, type Trend, TrendLine } from './vital-field.tsx';

export function PressureFields({
  form,
  context,
  trend,
  disabled,
  onChange,
}: {
  form: VitalsForm;
  context: VitalsContext | undefined;
  trend: Trend | null;
  disabled: boolean;
  onChange: (vital: Vital, text: string) => void;
}) {
  const text = useClinicalText();
  const crossed = pressureOrder(form);
  const field = (vital: 'systolic' | 'diastolic') => {
    const { scale, min, max } = VITAL_RULES[vital];
    const error =
      limitError(text, vital, form[vital]) ??
      (crossed && vital === 'systolic' ? text('vitalPressureOrder') : undefined);
    return (
      <DecimalField
        label={text(VITAL_WORD[vital])}
        className="min-w-0 flex-1"
        value={form[vital]}
        scale={scale}
        min={min}
        max={max}
        unit={UNIT[vital]}
        disabled={disabled}
        onValueChange={(typed) => {
          onChange(vital, typed);
        }}
        {...(error === undefined ? {} : { error })}
      />
    );
  };
  return (
    <fieldset
      data-testid="vital-pressure"
      className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0 sm:col-span-2"
    >
      <legend className="mb-2 p-0 text-data leading-body font-medium">
        {text('vitalsPressureField')}
      </legend>
      <div className="flex items-start gap-4">
        {field('systolic')}
        {field('diastolic')}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {(['systolic', 'diastolic'] as const).map((vital) => (
          <RangeMark
            key={vital}
            name={text(VITAL_WORD[vital])}
            value={valueOf(vital, form[vital])}
            range={rangeFor(context, vital)}
          />
        ))}
      </div>
      <TrendLine trend={trend} />
    </fieldset>
  );
}

export function BmiLine({
  form,
  context,
}: {
  form: VitalsForm;
  context: VitalsContext | undefined;
}) {
  const text = useClinicalText();
  const bmi = bmiFor(form);
  const weight = valueOf('weight', form.weight);
  const height = valueOf('height', form.height);
  const child = context !== undefined && context.ageBand !== 'adult';
  let note = text('vitalBmiHow');
  if (bmi !== null) note = `kg/m² · ${text(child ? 'vitalBmiChild' : 'vitalBmiFormula')}`;
  else if (weight !== null) note = text('vitalBmiNoHeight');
  else if (height !== null) note = text('vitalBmiNoWeight');
  return (
    <div
      data-testid="vital-bmi"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-control bg-bg-surface-raised px-3 py-2 text-data leading-body"
    >
      <span>{text('vitalBmi')}</span>
      <b className="tabular-nums">{bmi ?? '—'}</b>
      <span className="text-caption leading-body text-text-muted">{note}</span>
      <RangeMark value={bmi} range={rangeFor(context, 'bmi')} />
    </div>
  );
}
