// One doctor's row of «إعدادات الدور» (slice A-05-15; drawing `A05QueueSettings`; spec A-05
// criteria 29, 44): the walk-in rule («بعد كل N محجوزين» or «حسب الوصول», N 1–10), the live
// example of the order under it (I18), the default room or «بلا غرفة» (G17), and «حفظ» once
// something changed. A rule saved applies from the doctor's next occurrence (G16), shown while it
// waits; the room applies at once. Read only in a support session.

import { Avatar, Button, NumberInput, SegmentedControl, Select } from '@shifa/ui';
import { useState } from 'react';
import { wallClock } from '../../appointments/time.ts';
import { useUnsaved } from '../../branch-change/unsaved.ts';
import { useSchedulingText, WEEKDAY_WORD } from '../../scheduling/text.ts';
import { orderExample, weekSpan } from './order-example.ts';
import { type DoctorSetting, SETUP_LIMITS, type WalkInRule } from './setup-data.ts';
import { useSetupText } from './text.ts';

const NONE = 'none';

export interface DoctorDraft {
  walkInRule: WalkInRule;
  n: number;
  defaultRoomId: string | null;
}

function useModesLine() {
  const text = useSetupText();
  const days = useSchedulingText();
  return (doctor: DoctorSetting) => {
    const { modes, weekdays } = doctor.modesSummary;
    const mode =
      modes.includes('slot') && modes.includes('queue')
        ? text('modeBoth')
        : modes.includes('queue')
          ? text('modeQueue')
          : modes.includes('slot')
            ? text('modeSlot')
            : text('modeNone');
    const { places, range } = weekSpan(weekdays);
    const name = (place: number) => days(WEEKDAY_WORD[place] ?? 'daySat');
    const first = places[0];
    const last = places[places.length - 1];
    const when =
      range && first !== undefined && last !== undefined
        ? `${name(first)}–${name(last)}`
        : places.map(name).join('، ');
    return when === '' ? mode : `${mode} · ${when}`;
  };
}

export function DoctorRow({
  doctor,
  rooms,
  timeZone,
  readOnly,
  busy,
  onSave,
}: {
  doctor: DoctorSetting;
  rooms: readonly { id: string; name: string }[];
  timeZone: string;
  readOnly: boolean;
  busy: boolean;
  onSave: (draft: DoctorDraft) => void;
}) {
  const text = useSetupText();
  const modes = useModesLine();
  const [draft, setDraft] = useState<DoctorDraft>({
    walkInRule: doctor.pending?.walkInRule ?? doctor.walkInRule,
    n: doctor.pending?.n ?? doctor.n,
    defaultRoomId: doctor.defaultRoomId,
  });
  const saved = {
    walkInRule: doctor.pending?.walkInRule ?? doctor.walkInRule,
    n: doctor.pending?.n ?? doctor.n,
    defaultRoomId: doctor.defaultRoomId,
  };
  const dirty =
    draft.walkInRule !== saved.walkInRule ||
    (draft.walkInRule === 'every_n' && draft.n !== saved.n) ||
    draft.defaultRoomId !== saved.defaultRoomId;
  useUnsaved({ unsaved: () => dirty && !readOnly });
  const example = orderExample(draft.walkInRule, draft.n);
  const pending = doctor.pending;
  return (
    <div
      data-testid="queue-setting-row"
      className="grid items-start gap-4 border-b border-border-default px-4 py-4 last:border-b-0 lg:grid-cols-4"
    >
      <div className="flex min-w-0 items-center gap-3">
        <Avatar name={doctor.name.replace(/^د\.\s*/u, '')} size="md" />
        <span className="flex min-w-0 flex-col">
          <strong className="truncate text-data">{doctor.name}</strong>
          <span className="text-caption text-text-muted">{modes(doctor)}</span>
        </span>
      </div>
      <div className="flex min-w-0 flex-col gap-3 lg:col-span-2">
        <div className="flex flex-wrap items-end gap-3">
          <SegmentedControl
            aria-label={text('ruleAria', { name: doctor.name })}
            items={[
              { value: 'every_n', label: text('ruleEveryN') },
              { value: 'arrival', label: text('ruleArrival') },
            ]}
            value={draft.walkInRule}
            disabled={readOnly}
            onValueChange={(value) => {
              setDraft((d) => ({ ...d, walkInRule: value === 'arrival' ? 'arrival' : 'every_n' }));
            }}
          />
          {draft.walkInRule === 'every_n' && (
            <NumberInput
              className="w-(--shifa-width-60)"
              label={text('nLabel')}
              unit={text('nUnit')}
              min={SETUP_LIMITS.nMin}
              max={SETUP_LIMITS.nMax}
              value={draft.n}
              disabled={readOnly}
              onValueChange={(value) => {
                if (value !== null) setDraft((d) => ({ ...d, n: value }));
              }}
            />
          )}
        </div>
        <p
          data-testid="queue-order-example"
          className="m-0 flex flex-wrap items-center gap-1 text-caption text-text-muted"
          aria-label={example ? text('exampleAria', { n: draft.n }) : text('ruleArrival')}
        >
          <span>{text('example')}</span>
          {example ? (
            example.map((place, index) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: the places of a fixed sequence
                key={index}
                data-kind={place}
                className={
                  place === 'walk_in'
                    ? 'rounded-control bg-status-info-bg px-2 text-status-info-fg'
                    : 'rounded-control bg-selection-subtle px-2'
                }
              >
                {place === 'walk_in' ? text('exampleWalkIn') : text('exampleBooked')}
              </span>
            ))
          ) : (
            <span>{text('exampleArrival')}</span>
          )}
        </p>
        {pending && (
          <p className="m-0 text-caption text-status-info-fg">
            {pending.walkInRule === 'arrival'
              ? text('pendingArrival', { date: wallDate(pending.appliesFrom, timeZone) })
              : text('pendingEveryN', {
                  n: pending.n,
                  date: wallDate(pending.appliesFrom, timeZone),
                })}
          </p>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        <Select
          label={text('roomLabel')}
          hint={text('roomHint')}
          items={[
            { value: NONE, label: text('noRoom') },
            ...rooms.map((r) => ({ value: r.id, label: r.name })),
          ]}
          value={draft.defaultRoomId ?? NONE}
          disabled={readOnly}
          onValueChange={(value) => {
            setDraft((d) => ({
              ...d,
              defaultRoomId: value === null || value === NONE ? null : value,
            }));
          }}
        />
        {!readOnly && dirty && (
          <Button
            variant="primary"
            className="self-start"
            loading={busy}
            onClick={() => {
              onSave(draft);
            }}
          >
            {text('save')}
          </Button>
        )}
      </div>
    </div>
  );
}

/** «الخميس 5/12 · 09:00» in the branch's zone. */
export function wallDate(instant: string, timeZone: string): string {
  const day = new Intl.DateTimeFormat('ar-SY-u-nu-latn', {
    timeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'numeric',
  })
    .format(new Date(instant))
    // The mark between day and month turns them round on a page in Arabic: «12/5» for 5/12.
    .replaceAll('\u200f', '');
  return `${day} · ${wallClock(instant, timeZone)}`;
}
