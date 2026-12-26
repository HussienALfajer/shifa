// The seven days of the week editor (slice A-04-08 part 1; `A04Hours`; criteria 4, 22, 26, 28;
// improvements 23, 26): per day a switch, its shifts (from, to, «بالوقت» / «بأرقام الدور», the
// capacity of a queue shift, delete), each shift's load («16 موعدًا» or «~8 د للرقم») and the line
// of its error; «+» adds a shift and the copy button copies the day onto others.
import {
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  Icon,
  IconButton,
  NumberInput,
  SegmentedControl,
  Switch,
  TimeInput,
} from '@shifa/ui';
import { useState } from 'react';
import { WEEKDAYS } from '../format.ts';
import {
  type SchedulingText,
  SHIFT_REASON_WORD,
  useSchedulingText,
  WEEKDAY_WORD,
} from '../text.ts';
import {
  CAPACITY_MAX,
  CAPACITY_MIN,
  DEFAULT_CAPACITY,
  type ShiftDraft,
  type ShiftProblem,
  shiftLoad,
} from './week-draft.ts';

export interface DayProps {
  shifts: readonly ShiftDraft[];
  step: number;
  overbook: number;
  problems: ReadonlyMap<string, ShiftProblem>;
  /** The other branch's words for a shift refused with `shift_overlap`, by shift key. */
  overlapText: ReadonlyMap<string, string>;
  readOnly: boolean;
  onChange: (key: string, change: Partial<ShiftDraft>) => void;
  onRemove: (key: string) => void;
  onAdd: (weekday: number) => void;
  onToggle: (weekday: number, on: boolean) => void;
  onCopy: (weekday: number, to: number[]) => void;
}

/** The numbers the rules' messages name (OD-20: digits are arguments, never in the text). */
const RULE_VALUES = { end: '24:00', midnight: '00:00', min: CAPACITY_MIN, max: CAPACITY_MAX };

function loadText(text: SchedulingText, shift: ShiftDraft, step: number, overbook: number) {
  const load = shiftLoad(shift, step);
  if (load === null) return null;
  if (shift.mode === 'slot') {
    return { strong: text('slotsCount', { count: load }), note: text('slotsNote', { step }) };
  }
  return { strong: text('queuePace', { minutes: load, overbook }), note: '' };
}

function ShiftRow({
  shift,
  day,
  index,
  props,
}: {
  shift: ShiftDraft;
  day: string;
  index: number;
  props: DayProps;
}) {
  const text = useSchedulingText();
  const problem = props.problems.get(shift.key);
  const overlap = props.overlapText.get(shift.key);
  const message =
    overlap ?? (problem ? text(SHIFT_REASON_WORD[problem.reason], RULE_VALUES) : null);
  const load = loadText(text, shift, props.step, props.overbook);
  const range = `${shift.start ?? ''}–${shift.end ?? ''}`;
  return (
    <div
      data-testid="shift"
      data-weekday={shift.weekday}
      className={
        message
          ? 'flex flex-wrap items-end gap-3 rounded-control border border-status-danger-border bg-status-danger-bg p-3'
          : 'flex flex-wrap items-end gap-3 rounded-control border border-border-default p-3'
      }
    >
      <TimeInput
        className="w-(--shifa-width-37-5)"
        label={text('from')}
        value={shift.start}
        disabled={props.readOnly}
        error={problem?.field === 'start' && !overlap ? ' ' : undefined}
        onValueChange={(v) => {
          props.onChange(shift.key, { start: v });
        }}
      />
      <TimeInput
        className="w-(--shifa-width-37-5)"
        label={text('to')}
        value={shift.end}
        disabled={props.readOnly}
        error={problem?.field === 'end' && !overlap ? ' ' : undefined}
        onValueChange={(v) => {
          props.onChange(shift.key, { end: v });
        }}
      />
      <SegmentedControl
        aria-label={text('shiftModeOf', { day, n: index + 1 })}
        value={shift.mode}
        disabled={props.readOnly}
        items={[
          { value: 'slot', label: text('modeSlot') },
          { value: 'queue', label: text('modeQueue') },
        ]}
        onValueChange={(v) => {
          const mode = v === 'queue' ? 'queue' : 'slot';
          props.onChange(shift.key, {
            mode,
            capacity: mode === 'queue' ? (shift.capacity ?? DEFAULT_CAPACITY) : null,
          });
        }}
      />
      {shift.mode === 'queue' && (
        <NumberInput
          className="w-(--shifa-width-37-5)"
          label={text('capacity')}
          unit={text('capacityUnit')}
          min={CAPACITY_MIN}
          max={CAPACITY_MAX}
          value={shift.capacity}
          disabled={props.readOnly}
          error={problem?.field === 'capacity' ? ' ' : undefined}
          onValueChange={(v) => {
            props.onChange(shift.key, { capacity: v });
          }}
        />
      )}
      <span className="flex-1" />
      {!props.readOnly && (
        <IconButton
          icon="trash"
          variant="ghost"
          size="sm"
          label={text('removeShift', { day, range })}
          onClick={() => {
            props.onRemove(shift.key);
          }}
        />
      )}
      {load && (
        <span className="flex w-full flex-wrap gap-2 text-caption text-text-muted">
          <b className="font-semibold text-text-default">{load.strong}</b>
          {load.note !== '' && <span>{load.note}</span>}
        </span>
      )}
      {message && (
        <span
          role="alert"
          className="flex w-full items-center gap-2 text-caption text-status-danger-fg"
        >
          <Icon name="warning" size="sm" />
          {message}
        </span>
      )}
    </div>
  );
}

function CopyDay({ weekday, onCopy }: { weekday: number; onCopy: (to: number[]) => void }) {
  const text = useSchedulingText();
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState<number[]>([]);
  const day = text(WEEKDAY_WORD[weekday] ?? 'daySat');
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setTo([]);
      }}
    >
      <IconButton
        icon="copy"
        variant="ghost"
        size="sm"
        label={text('copyDay', { day })}
        onClick={() => {
          setOpen(true);
        }}
      />
      <DialogContent title={text('copyDayTitle', { day })} description={text('copyDayText')}>
        <div className="flex flex-col gap-2">
          {WEEKDAYS.filter((d) => d !== weekday).map((d) => (
            <Checkbox
              key={d}
              checked={to.includes(d)}
              onCheckedChange={(on) => {
                setTo((now) => (on ? [...now, d] : now.filter((x) => x !== d)));
              }}
            >
              {text(WEEKDAY_WORD[d])}
            </Checkbox>
          ))}
        </div>
        <DialogActions>
          <DialogClose>{text('back')}</DialogClose>
          <Button
            variant="primary"
            disabled={to.length === 0}
            onClick={() => {
              onCopy(to);
              setOpen(false);
            }}
          >
            {text('copyAction')}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}

export function WeekDays(props: DayProps) {
  const text = useSchedulingText();
  return (
    <ul aria-label={text('weekDays')} className="m-0 flex list-none flex-col gap-3 p-0">
      {WEEKDAYS.map((weekday) => {
        const day = text(WEEKDAY_WORD[weekday]);
        const shifts = props.shifts.filter((s) => s.weekday === weekday);
        const queue = shifts.find((s) => s.mode === 'queue');
        const pace = queue ? shiftLoad(queue, props.step) : null;
        const count = text('shiftsCount', { count: shifts.length });
        return (
          <li
            key={weekday}
            data-testid="day"
            className="flex flex-col gap-3 border-b border-border-default pb-3 last:border-b-0 md:flex-row md:items-start"
          >
            <div className="flex w-(--shifa-width-37-5) shrink-0 flex-col gap-1">
              <Switch
                checked={shifts.length > 0}
                disabled={props.readOnly}
                onCheckedChange={(on) => {
                  props.onToggle(weekday, on);
                }}
              >
                {day}
              </Switch>
              {shifts.length > 0 && (
                <span className="text-caption text-text-muted">
                  {pace === null ? count : text('dayPace', { count, minutes: pace })}
                </span>
              )}
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              {shifts.length === 0 && (
                <span className="text-data text-text-muted">
                  {weekday === 6 ? text('dayOffWeekend') : text('dayOff')}
                </span>
              )}
              {shifts.map((s, i) => (
                <ShiftRow key={s.key} shift={s} day={day} index={i} props={props} />
              ))}
            </div>
            {!props.readOnly && (
              <div className="flex shrink-0 gap-1">
                <IconButton
                  icon="plus"
                  variant="ghost"
                  size="sm"
                  label={text('addShift', { day })}
                  onClick={() => {
                    props.onAdd(weekday);
                  }}
                />
                {shifts.length > 0 && (
                  <CopyDay
                    weekday={weekday}
                    onCopy={(to) => {
                      props.onCopy(weekday, to);
                    }}
                  />
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
