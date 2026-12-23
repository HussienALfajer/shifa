// DecimalField (slice A-07-10, OD-214), as the owner approved the sheet on 2026-12-16 ("Shifa
// Screens · Clinic web", page "Proposals", A07SheetDecimal): a decimal number typed as text and
// kept as text, for the vital signs, percentages and cash units. The field box of Input, left to
// right in Arabic too, with the unit at the far end or the currency in front; no steppers (a
// measured number is typed). Arabic-Indic digits, «٫» and a comma are read as Western digits and a
// dot; a place too many, a value out of range or a minus is refused in words, never rounded or
// corrected; an amount is grouped once the field is left. Behaviour from UI SDK's Input.
import { Input as BaseInput } from '@ui-sdk/react/input';
import { type ReactNode, type Ref, useId, useLayoutEffect, useRef, useState } from 'react';
import { FieldGroup } from '../field/field-group.tsx';
import { FIELD_BOX, FieldShell, hasError, useFieldAutoComplete } from '../field/field-shell.tsx';
import { CONTROL_TEXT } from '../input/input.tsx';
import { cn } from '../lib/cn.ts';
import { type Direction, useDirection } from '../providers/direction-provider.tsx';
import {
  checkDecimal,
  type DecimalCheck,
  type DecimalRules,
  formatGrouped,
  neighbours,
  normalizeDecimalInput,
  tidyDecimal,
} from './decimal-text.ts';

export type DecimalFieldSize = 'sm' | 'md';

export interface DecimalFieldProps {
  /** The visible label; the messages use it («الحرارة بين 25 و45»). */
  label?: string | undefined;
  /** The name when no label is shown (a cell of a table). */
  'aria-label'?: string | undefined;
  /** Decimal text (`37.9`), Western digits, a dot; empty for none. */
  value?: string | undefined;
  defaultValue?: string | undefined;
  /** The text as typed, in Western digits: also one not complete («64.») or refused. */
  onValueChange?: ((value: string) => void) | undefined;
  /** Decimal places allowed; 0 for whole numbers. */
  scale: number;
  /** Bounds as decimal text, both included. */
  min?: string | undefined;
  max?: string | undefined;
  allowNegative?: boolean | undefined;
  /** After the number («°C», «%»). */
  unit?: string | undefined;
  /** Before the number: a currency. The amount is grouped («1,250,000») once the field is left. */
  prefix?: string | undefined;
  /** md 44 px (default), sm 36 px for dense forms and tables. */
  size?: DecimalFieldSize | undefined;
  placeholder?: string | undefined;
  hint?: ReactNode | undefined;
  /** From the form or the server; it takes the place of the field's own message. */
  error?: ReactNode | undefined;
  required?: boolean | undefined;
  disabled?: boolean | undefined;
  readOnly?: boolean | undefined;
  ref?: Ref<HTMLInputElement> | undefined;
  className?: string | undefined;
}

const PLACES_AR = ['رقم صحيح بلا كسور', 'رقم عشري واحد فقط', 'رقمان عشريان فقط'];
const PLACES_EN = ['Whole numbers only', 'One decimal place only'];

/** The field's own message for a refused number, in the language of the direction. */
export function decimalMessage(
  problem: DecimalCheck,
  text: string,
  rules: DecimalRules,
  label: string,
  dir: Direction,
): string | null {
  const { scale, min, max } = rules;
  const ar = dir === 'rtl';
  const low = min === undefined ? undefined : formatGrouped(min);
  const high = max === undefined ? undefined : formatGrouped(max);
  switch (problem) {
    case 'ok':
      return null;
    case 'incomplete':
    case 'malformed':
      return ar ? 'اكتب رقمًا فقط، مثل 12 أو 12.5' : 'Type a number only, like 12 or 12.5';
    case 'negative':
      return ar ? 'لا قيم سالبة هنا' : 'No negative values here';
    case 'scale': {
      // Never offers a number the field would refuse («100.01» of a percentage).
      const near = neighbours(text, scale)
        .filter((number) => checkDecimal(number, rules) === 'ok')
        .map(formatGrouped);
      const rule = ar
        ? (PLACES_AR[scale] ?? `${String(scale)} أرقام عشرية فقط`)
        : (PLACES_EN[scale] ?? `${String(scale)} decimal places only`);
      return near.length === 0 ? rule : `${rule}: ${near.join(ar ? ' أو ' : ' or ')}`;
    }
    case 'below_min':
    case 'above_max':
      if (low !== undefined && high !== undefined)
        return ar ? `${label} بين ${low} و${high}` : `${label}: between ${low} and ${high}`;
      if (low !== undefined) return ar ? `${label}: ${low} أو أكثر` : `${label}: ${low} or more`;
      return ar ? `${label}: ${high ?? ''} أو أقل` : `${label}: ${high ?? ''} or less`;
  }
}

/** Shown while typing: more keys cannot make these right. The rest wait until the field is left. */
const AT_ONCE: ReadonlySet<DecimalCheck> = new Set(['malformed', 'negative', 'scale', 'above_max']);

export function DecimalField({
  label,
  'aria-label': ariaLabel,
  value,
  defaultValue = '',
  onValueChange,
  scale,
  min,
  max,
  allowNegative = false,
  unit,
  prefix,
  size = 'md',
  placeholder,
  hint,
  error,
  required,
  disabled = false,
  readOnly = false,
  ref,
  className,
}: DecimalFieldProps) {
  const dir = useDirection();
  const affixId = useId();
  const autoComplete = useFieldAutoComplete() ?? 'off';
  const [own, setOwn] = useState(defaultValue);
  const [focused, setFocused] = useState(false);
  // A composing keyboard's text stays raw until it lands: changing it would break the composition.
  const [composing, setComposing] = useState<string | null>(null);
  const input = useRef<HTMLInputElement | null>(null);
  const pasted = useRef(false);
  const caret = useRef<number | null>(null);
  const [, redraw] = useState(0);
  const text = value ?? own;

  const rules = { scale, min, max, allowNegative };
  const problem = checkDecimal(text, rules);
  const late = !AT_ONCE.has(problem) || (problem === 'above_max' && text.startsWith('-'));
  const ownError =
    disabled || readOnly || (focused && late)
      ? null
      : decimalMessage(
          problem,
          text,
          rules,
          label ?? ariaLabel ?? (dir === 'rtl' ? 'القيمة' : 'Value'),
          dir,
        );

  const report = (next: string) => {
    if (next === text) return;
    setOwn(next);
    onValueChange?.(next);
  };
  const accept = (raw: string, at: number | null) => {
    const options = { grouped: pasted.current && prefix !== undefined };
    pasted.current = false;
    const next = normalizeDecimalInput(raw, options);
    if (next !== raw && at !== null) {
      // The caret keeps its place in the number when marks before it are dropped. A mark that
      // leaves the number as it was («1» then a space) still renders, so the place is used now and
      // never by the next key.
      caret.current = Math.min(normalizeDecimalInput(raw.slice(0, at)).length, next.length);
      redraw((count) => count + 1);
    }
    report(next);
  };
  const tidy = () => {
    const next = tidyDecimal(text);
    if (next !== null) report(next);
  };

  useLayoutEffect(() => {
    const at = caret.current;
    caret.current = null;
    if (at !== null) input.current?.setSelectionRange(at, at);
  });

  const setRef = (node: HTMLInputElement | null) => {
    input.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref) ref.current = node;
  };

  const shown = composing ?? (prefix !== undefined && !focused ? formatGrouped(text) : text);
  const affix = prefix ?? unit;
  return (
    <FieldShell
      label={label}
      hint={hint}
      error={hasError(error) ? error : ownError}
      required={required}
      disabled={disabled}
      className={className}
    >
      <FieldGroup
        // A number and its unit read left to right in Arabic too, as on the sheet.
        dir="ltr"
        data-focus-ring=""
        className={cn(
          FIELD_BOX,
          'px-3',
          size === 'sm' && 'min-h-(--shifa-size-control-sm) text-data',
          readOnly && !disabled && 'border-dashed',
        )}
      >
        {prefix !== undefined && (
          <span id={affixId} dir="auto" className="shrink-0 text-200 text-text-muted">
            {prefix}
          </span>
        )}
        <BaseInput
          ref={setRef}
          type="text"
          inputMode="decimal"
          autoComplete={autoComplete}
          value={shown}
          onValueChange={(raw: string) => {
            if (composing === null) accept(raw, input.current?.selectionStart ?? null);
            else setComposing(raw);
          }}
          onPaste={() => {
            pasted.current = true;
          }}
          onCompositionStart={() => {
            setComposing(input.current?.value ?? shown);
          }}
          onCompositionEnd={() => {
            setComposing(null);
            accept(input.current?.value ?? text, input.current?.selectionStart ?? null);
          }}
          onFocus={() => {
            setFocused(true);
          }}
          onBlur={() => {
            setFocused(false);
            tidy();
          }}
          onKeyDown={(event) => {
            // Enter submits the form: the number goes tidy.
            if (event.key === 'Enter') tidy();
          }}
          {...(ariaLabel === undefined ? {} : { 'aria-label': ariaLabel })}
          {...(affix === undefined ? {} : { 'aria-describedby': affixId })}
          {...(placeholder === undefined ? {} : { placeholder })}
          {...(required === true ? { required: true } : {})}
          {...(disabled ? { disabled: true } : {})}
          {...(readOnly ? { readOnly: true } : {})}
          className={cn(
            CONTROL_TEXT,
            'text-start tabular-nums',
            size === 'sm' && 'text-data leading-heading',
          )}
        />
        {prefix === undefined && unit !== undefined && (
          <span id={affixId} dir="auto" className="shrink-0 text-200 text-text-muted">
            {unit}
          </span>
        )}
      </FieldGroup>
    </FieldShell>
  );
}
