// The editor of one line, under it (slice A-08-06; `A08Prescription` state `editor`; spec A-08
// criteria 6, 8, 39, 42, 54): the usual choices are one press each, everything else is typed, and the
// line says at once what will be printed. No dose is proposed: an open field stays open until the
// doctor fills it.
import { isCountable, quantityOf } from '@shifa/clinical-templates/instruction';
import { PRESCRIPTION_RULES } from '@shifa/contracts';
import type { PrescriptionsKey } from '@shifa/i18n';
import { Button, Input, NumberInput, SegmentedControl, Textarea, ToggleChip } from '@shifa/ui';
import { useEffect, useRef, useState } from 'react';
import { AmountRow, NUMBER, Row } from './line-amount.tsx';
import {
  type Dose,
  type DraftLine,
  instructionWords,
  missingOf,
  nameOf,
  oneLine,
  piecesOf,
  withDose,
} from './model.ts';
import { missingWords, type RxText, useRxText } from './text.ts';

const PER_DAY = [1, 2, 3, 4, 5, 6];
const HOURS_USUAL = 8;

function FrequencyRow({
  text,
  dose,
  set,
}: {
  text: RxText;
  dose: Dose;
  set: (part: Partial<Dose>) => void;
}) {
  const { frequency, asNeeded } = dose;
  // The number of hours is being typed again: its field stays while it is empty.
  const [hours, setHours] = useState(false);
  const kind = frequency?.kind ?? (hours ? 'everyHours' : null);
  return (
    <Row label={text('frequency')}>
      {PER_DAY.map((n) => (
        <ToggleChip
          key={n}
          pressed={kind === 'perDay' && frequency?.value === n}
          onClick={() => {
            setHours(false);
            set({ frequency: { kind: 'perDay', value: n } });
          }}
        >
          {text('frequencyDay', { count: n })}
        </ToggleChip>
      ))}
      <ToggleChip
        pressed={kind === 'everyHours'}
        onClick={() => {
          if (kind !== 'everyHours') set({ frequency: { kind: 'everyHours', value: HOURS_USUAL } });
        }}
      >
        {text('frequencyHours')}
      </ToggleChip>
      <ToggleChip
        pressed={kind === 'once'}
        onClick={() => {
          setHours(false);
          // One dose has no duration, and is not «عند اللزوم».
          set({ frequency: { kind: 'once', value: null }, duration: null, asNeeded: false });
        }}
      >
        {text('frequencyOnce')}
      </ToggleChip>
      {kind === 'everyHours' && (
        <NumberInput
          label={text('frequencyHoursField')}
          unit={text('hourUnit')}
          min={1}
          max={72}
          value={frequency?.value ?? null}
          onValueChange={(n) => {
            setHours(n === null);
            set({ frequency: n === null ? null : { kind: 'everyHours', value: Math.round(n) } });
          }}
          className={NUMBER}
        />
      )}
      {kind !== 'once' && (
        <ToggleChip
          pressed={asNeeded}
          onClick={() => {
            set({ asNeeded: !asNeeded });
          }}
        >
          {text('asNeeded')}
        </ToggleChip>
      )}
    </Row>
  );
}

const TIMINGS = {
  none: 'timingNone',
  before: 'timingBefore',
  with: 'timingWith',
  after: 'timingAfter',
  bedtime: 'timingBedtime',
} as const satisfies Record<NonNullable<Dose['timing']>, PrescriptionsKey>;

const DAYS = [3, 5, 7, 10, 14];
const DAY_UNITS = [
  { value: 'day', word: 'unitDay' },
  { value: 'week', word: 'unitWeek' },
  { value: 'month', word: 'unitMonth' },
] as const satisfies { value: string; word: PrescriptionsKey }[];
type SpanUnit = (typeof DAY_UNITS)[number]['value'];

function DurationRow({
  text,
  dose,
  set,
  unit,
  onUnit,
}: {
  text: RxText;
  dose: Dose;
  set: (part: Partial<Dose>) => void;
  /** Chosen before the number is typed. */
  unit: SpanUnit;
  onUnit: (unit: SpanUnit) => void;
}) {
  const { duration } = dose;
  const ongoing = duration?.unit === 'ongoing';
  const count = duration?.count ?? null;
  return (
    <Row label={text('duration')}>
      {DAYS.map((n) => (
        <ToggleChip
          key={n}
          pressed={duration?.unit === 'day' && count === n}
          onClick={() => {
            onUnit('day');
            set({ duration: { unit: 'day', count: n } });
          }}
        >
          {text('durationDays', { count: n })}
        </ToggleChip>
      ))}
      <ToggleChip
        pressed={ongoing}
        onClick={() => {
          set({ duration: ongoing ? null : { unit: 'ongoing', count: null } });
        }}
      >
        {text('durationOngoing')}
      </ToggleChip>
      {!ongoing && (
        <div className="flex w-full flex-wrap items-end gap-2">
          <NumberInput
            label={text('durationOther')}
            min={1}
            max={365}
            value={count}
            onValueChange={(n) => {
              set({ duration: n === null ? null : { unit, count: Math.round(n) } });
            }}
            className={NUMBER}
          />
          <SegmentedControl
            aria-label={text('durationUnit')}
            items={DAY_UNITS.map(({ value, word }) => ({ value, label: text(word) }))}
            value={unit}
            onValueChange={(value) => {
              const next = DAY_UNITS.find((u) => u.value === value)?.value;
              if (next === undefined) return;
              onUnit(next);
              if (count !== null) set({ duration: { unit: next, count } });
            }}
          />
        </div>
      )}
    </Row>
  );
}

function QuantityRow({
  text,
  line,
  dose,
  onChange,
}: {
  text: RxText;
  line: DraftLine;
  dose: Dose;
  onChange: (line: DraftLine) => void;
}) {
  const counted = quantityOf(dose);
  const shown = piecesOf(line);
  return (
    <Row label={text('quantity')}>
      <NumberInput
        label={text('quantityField')}
        min={1}
        max={PRESCRIPTION_RULES.quantityMax}
        value={shown}
        onValueChange={(n) => {
          // The number shown while it follows the dose is not one the doctor typed.
          if (n === shown) return;
          const typed = n === null ? null : Math.round(n);
          onChange({
            ...line,
            quantity:
              typed === null
                ? null
                : { value: typed === counted ? null : typed, computed: typed === counted },
          });
        }}
        className={NUMBER}
      />
      {counted !== null && (
        <span className="min-w-0 text-caption leading-body text-text-muted">
          {shown === counted
            ? text('quantityComputed')
            : text('quantityWouldBe', { count: counted })}
        </span>
      )}
    </Row>
  );
}

export interface LineEditorProps {
  line: DraftLine;
  onChange: (line: DraftLine) => void;
  onDone: () => void;
  /** «احفظها كجرعتي المعتادة»; absent for free text and without a connection. */
  usual?: { saved: boolean; busy: boolean; onSave: () => void } | undefined;
  /** On a phone the arrows are here: there is no room beside the name. */
  move?: { up: boolean; down: boolean; onMove: (by: -1 | 1) => void } | undefined;
  /** Only the dose is written, as one's usual one (A-08-07): no number of pieces, no note. */
  doseOnly?: { label: string; busy: boolean } | undefined;
}

export function LineEditor({ line, onChange, onDone, usual, move, doseOnly }: LineEditorProps) {
  const text = useRxText();
  const place = useRef<HTMLDivElement>(null);
  const [unit, setUnit] = useState<SpanUnit>(() => {
    const said = line.dose?.duration?.unit;
    return said === undefined || said === 'ongoing' ? 'day' : said;
  });
  // Opened by adding or by «عدّل»: the next Tab is its first choice.
  useEffect(() => {
    place.current?.focus({ preventScroll: true });
    place.current?.scrollIntoView({ block: 'nearest' });
  }, []);
  const { dose, free } = line;
  const set = (part: Partial<Dose>) => {
    if (dose !== null) onChange(withDose(line, { ...dose, ...part }));
  };
  const missing = missingOf(line);
  return (
    <div
      ref={place}
      tabIndex={-1}
      role="group"
      aria-label={text('editorOf', { name: nameOf(line) })}
      data-testid="line-editor"
      className="flex flex-col gap-4 border-t border-border-default pt-4 outline-none"
    >
      {free !== null && (
        <Row label={text('instructions')}>
          <Textarea
            label={text('instructionsField')}
            dir="auto"
            value={free.instruction}
            maxLength={PRESCRIPTION_RULES.freeInstructionMax}
            onValueChange={(instruction) => {
              onChange({ ...line, free: { ...free, instruction: oneLine(instruction) } });
            }}
            className="w-full"
          />
        </Row>
      )}
      {dose !== null && (
        <>
          <AmountRow text={text} line={line} dose={dose} set={set} />
          <FrequencyRow text={text} dose={dose} set={set} />
          <Row label={text('timing')}>
            {Object.entries(TIMINGS).map(([value, word]) => (
              <ToggleChip
                key={value}
                pressed={(dose.timing ?? 'none') === value}
                onClick={() => {
                  set({ timing: value as keyof typeof TIMINGS });
                }}
              >
                {text(word)}
              </ToggleChip>
            ))}
          </Row>
          {dose.frequency?.kind !== 'once' && (
            <DurationRow text={text} dose={dose} set={set} unit={unit} onUnit={setUnit} />
          )}
          {/* Bottles and tubes are not counted (criterion 42). */}
          {isCountable(dose.unit) && doseOnly === undefined && (
            <QuantityRow text={text} line={line} dose={dose} onChange={onChange} />
          )}
        </>
      )}
      {doseOnly === undefined && (
        <Row label={text('note')}>
          <Input
            label={text('noteField')}
            dir="auto"
            value={line.note}
            maxLength={PRESCRIPTION_RULES.noteMax}
            onValueChange={(note) => {
              onChange({ ...line, note });
            }}
            className="w-full"
          />
        </Row>
      )}
      <p
        role="status"
        data-testid="will-print"
        className="m-0 flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-control border border-dashed border-border-strong bg-bg-surface px-4 py-3 text-body leading-body"
      >
        <span className="text-caption text-text-muted">
          {text(missing.length > 0 ? 'notYetPrint' : 'willPrint')}
        </span>
        <strong className="min-w-0 font-semibold break-words">
          {missing.length > 0 ? missingWords(text, missing) : instructionWords(line)}
        </strong>
      </p>
      <div className="flex flex-wrap items-center justify-end gap-2">
        {move !== undefined && (
          <>
            <Button
              variant="ghost"
              startIcon="caret-up"
              disabled={!move.up}
              onClick={() => {
                move.onMove(-1);
              }}
            >
              {text('moveUp')}
            </Button>
            <Button
              variant="ghost"
              startIcon="caret-down"
              disabled={!move.down}
              onClick={() => {
                move.onMove(1);
              }}
            >
              {text('moveDown')}
            </Button>
          </>
        )}
        {usual !== undefined && (
          <Button
            variant="ghost"
            startIcon="check"
            loading={usual.busy}
            disabled={usual.saved}
            onClick={usual.onSave}
          >
            {text(usual.saved ? 'usualSaved' : 'usualSave')}
          </Button>
        )}
        <Button variant="primary" loading={doseOnly?.busy === true} onClick={onDone}>
          {doseOnly?.label ?? text('done')}
        </Button>
      </div>
    </div>
  );
}
