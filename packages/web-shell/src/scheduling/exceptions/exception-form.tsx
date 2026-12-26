// The exception form (slice A-04-08 part 1; `A04Exceptions` rows "Impact before saving", "Add",
// "Edit"; criteria 6, 26, 27, 30; gaps 24, 25, 28; improvements 28–30): the wide Drawer (full
// height on a phone) for a leave, an extra shift, a closure or «غياب طارئ اليوم»; the doctor (own
// only on «إجازاتي»), when (whole days or hours; a closure offers the next official holidays,
// moon-sighting dates marked estimated), the mode of an extra shift, the reason, and «الأثر على
// المواعيد» read from the preview as the form changes (≤ 20 bookings; `inactive` → the «يوم
// إجازة» warning). The save answers `exception_overlap`, `exception_past`, `shift_overlap`,
// `forbidden`, `stale` and no connection on the form; nothing is saved silently.
import {
  Button,
  Callout,
  DatePicker,
  Drawer,
  DrawerActions,
  DrawerContent,
  Input,
  NumberInput,
  Radio,
  RadioGroup,
  SegmentedControl,
  Select,
  TimeInput,
} from '@shifa/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useBelowDesktop } from '../../auth/media.ts';
import { useShell } from '../../providers.tsx';
import { type ScheduleException, schedulingKey } from '../data.ts';
import { FailureNotice } from '../notices.tsx';
import { type Failure, send } from '../outcome.ts';
import { CLOSURE_REASON_WORD, LEAVE_REASON_WORD, useSchedulingText } from '../text.ts';
import {
  CLOSURE_REASONS,
  checkDraft,
  createBody,
  type DraftField,
  type ExceptionDraft,
  fieldOf,
  LEAVE_REASONS,
  REASON_TEXT_MAX,
  updateBody,
} from './exception-draft.ts';
import { HolidayChips, ImpactNote } from './form-parts.tsx';

export interface FormContext {
  tenantId: string;
  branchId: string;
  branchName: string;
  timeZone: string;
  today: string;
  /** The doctors the member may choose (only themself on «إجازاتي»). */
  doctors: readonly { memberId: string; name: string }[];
  own: boolean;
}

interface Props {
  ctx: FormContext;
  start: ExceptionDraft;
  /** The item being edited; null for an add. */
  editing: ScheduleException | null;
  onClose: () => void;
  onSaved: (item: ScheduleException, draft: ExceptionDraft) => void;
  onReload: () => void;
}

export function ExceptionForm({ ctx, start, editing, onClose, onSaved, onReload }: Props) {
  const text = useSchedulingText();
  const { shell } = useShell();
  const narrow = useBelowDesktop();
  const [draft, setDraft] = useState(start);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [fields, setFields] = useState<Map<DraftField, string>>(new Map());
  const [overlap, setOverlap] = useState(false);
  const [busy, setBusy] = useState(false);
  const change = (part: Partial<ExceptionDraft>) => {
    setDraft((d) => ({ ...d, ...part }));
    setFields(new Map());
    setOverlap(false);
  };
  const problems = checkDraft(draft);
  const body = createBody(draft, ctx.branchId);
  // An edit previews against the stored item (its own route); an add with the create body. The words
  // of «أخرى» change nothing in the answer: typing them asks nothing again.
  const asked = { ...body, reasonText: null };
  const preview = useQuery({
    queryKey: [...schedulingKey(ctx.tenantId), 'exception-preview', editing?.id ?? null, asked],
    queryFn: async () => {
      const { data } = editing
        ? await shell.api.POST('/scheduling/exceptions/{id}/preview', {
            params: { path: { id: editing.id } },
            body: updateBody(draft, editing.updatedAt),
          })
        : await shell.api.POST('/scheduling/exceptions/preview', { body });
      if (!data) throw new Error('the exception preview failed');
      return data;
    },
    enabled: problems.size === 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  async function save() {
    const found = checkDraft(draft);
    setFields(found);
    if (found.size > 0) return;
    setBusy(true);
    setFailure(null);
    const result = editing
      ? await send(() =>
          shell.api.PATCH('/scheduling/exceptions/{id}', {
            params: { path: { id: editing.id } },
            body: updateBody(draft, editing.updatedAt),
          }),
        )
      : await send(() => shell.api.POST('/scheduling/exceptions', { body }));
    setBusy(false);
    if (result.ok) {
      onSaved(result.data, draft);
      return;
    }
    const f = result.failure;
    if (f.kind === 'invalid') {
      const map = new Map<DraftField, string>();
      for (const issue of f.issues) {
        const at = fieldOf(issue.path);
        // A timed item has one date: `to` is not shown, so its error goes on the day.
        const oneDay = draft.kind === 'extra' || (draft.kind === 'leave' && draft.span === 'part');
        const shown = at === 'to' && oneDay ? 'from' : at;
        if (shown) map.set(shown, issue.reason ?? 'range');
      }
      setFields(map);
      // A refusal no field shows (the mode, the reason) is never silent.
      if (map.size === 0) setFailure(f);
      return;
    }
    if (f.kind === 'refused' && f.code === 'exception_overlap') {
      setOverlap(true);
      return;
    }
    setFailure(f);
  }

  const leave = draft.kind === 'leave';
  const extra = draft.kind === 'extra';
  const closure = draft.kind === 'closure';
  const timed = extra || (leave && draft.span === 'part');
  // Its past days say who was absent on them, so the server refuses another first day.
  const started = editing !== null && editing.from < ctx.today;
  const err = (f: DraftField) => {
    const reason = fields.get(f);
    if (!reason) return undefined;
    if (f === 'reasonText') return text('reasonTextError', { max: REASON_TEXT_MAX });
    if (reason === 'effective_date') return text('effectiveDateShort');
    return reason === 'required' ? text('requiredField') : text('rangeError');
  };
  const title = draft.emergency
    ? text('formEmergency')
    : text(leave ? 'formLeave' : extra ? 'formExtra' : 'formClosure');
  const impact = preview.data;
  const reasons = closure ? CLOSURE_REASONS : LEAVE_REASONS;
  const words: Record<string, Parameters<typeof text>[0]> = closure
    ? CLOSURE_REASON_WORD
    : LEAVE_REASON_WORD;

  const section = 'flex flex-col gap-3 border-b border-border-default pb-4 last:border-b-0';
  return (
    <Drawer
      open
      side={narrow ? 'bottom' : 'end'}
      size="wide"
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DrawerContent
        data-testid="exception-form"
        title={title}
        description={text(closure ? 'formSubClosure' : 'formSub', { branch: ctx.branchName })}
        closeLabel={text('close')}
      >
        <div className="flex flex-col gap-4">
          {draft.emergency && (
            <Callout tone="warning" icon="warning" title={text('emergencyTitle')}>
              {text('emergencyText')}
            </Callout>
          )}
          {impact?.inactive === true && (
            <Callout tone="warning" icon="warning" title={text('inLeaveTitle')}>
              {text('inLeaveText')}
            </Callout>
          )}
          {overlap && (
            <Callout tone="danger" data-notice="exception-overlap">
              {text(extra ? 'extraOverlap' : 'leaveOverlap')}
            </Callout>
          )}
          {failure && (
            <FailureNotice failure={failure} onReload={onReload} timeZone={ctx.timeZone} />
          )}
          <section className={section} aria-label={text(closure ? 'branch' : 'doctor')}>
            <h3 className="m-0 text-heading-xs font-semibold">
              {text(closure ? 'branch' : 'doctor')}
            </h3>
            {closure ? (
              <Callout tone="info" icon="buildings">
                {text('closureScope', { branch: ctx.branchName })}
              </Callout>
            ) : (
              <Select
                label={text('doctor')}
                value={draft.memberId}
                disabled={ctx.own || editing !== null}
                hint={ctx.own ? text('doctorOwnHint') : text('doctorHint')}
                error={err('memberId')}
                items={ctx.doctors.map((d) => ({ value: d.memberId, label: d.name }))}
                onValueChange={(v) => {
                  change({ memberId: v });
                }}
              />
            )}
          </section>
          <section className={section} aria-label={text('when')}>
            <h3 className="m-0 text-heading-xs font-semibold">{text('when')}</h3>
            {leave && !draft.emergency && (
              <RadioGroup
                label={text('span')}
                orientation="horizontal"
                value={draft.span}
                disabled={started}
                onValueChange={(v) => {
                  change({
                    span: v === 'part' ? 'part' : 'days',
                    startTime: v === 'part' ? (draft.startTime ?? '11:00') : null,
                    endTime: v === 'part' ? (draft.endTime ?? '13:00') : null,
                  });
                }}
              >
                <Radio value="days">{text('spanDays')}</Radio>
                <Radio value="part">{text('spanPart')}</Radio>
              </RadioGroup>
            )}
            {closure && editing === null && (
              <HolidayChips
                today={ctx.today}
                chosen={draft.from}
                onPick={(h) => {
                  change({ from: h.from, to: h.to, reasonKey: 'holiday' });
                }}
              />
            )}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <DatePicker
                label={timed ? text('day') : text('fromDate')}
                min={ctx.today}
                value={draft.from}
                disabled={draft.emergency || started}
                hint={started ? text(closure ? 'startedHintClosure' : 'startedHint') : undefined}
                error={err('from')}
                onValueChange={(v) => {
                  if (v !== null) change({ from: v, to: draft.to < v ? v : draft.to });
                }}
              />
              {!timed && (
                <DatePicker
                  label={text('toDate')}
                  hint={text('toDateHint')}
                  min={draft.from < ctx.today ? ctx.today : draft.from}
                  value={draft.to}
                  error={err('to')}
                  onValueChange={(v) => {
                    if (v !== null) change({ to: v });
                  }}
                />
              )}
            </div>
            {timed && (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <TimeInput
                  label={text('fromTime')}
                  value={draft.startTime}
                  error={err('startTime')}
                  onValueChange={(v) => {
                    change({ startTime: v });
                  }}
                />
                <TimeInput
                  label={text('toTime')}
                  hint={text('midnightHint', { midnight: '00:00' })}
                  value={draft.endTime}
                  error={err('endTime')}
                  onValueChange={(v) => {
                    change({ endTime: v });
                  }}
                />
              </div>
            )}
            {extra && (
              <>
                <SegmentedControl
                  aria-label={text('shiftMode')}
                  value={draft.mode}
                  items={[
                    { value: 'slot', label: text('modeSlot') },
                    { value: 'queue', label: text('modeQueue') },
                  ]}
                  onValueChange={(v) => {
                    const mode = v === 'queue' ? 'queue' : 'slot';
                    change({ mode, capacity: mode === 'queue' ? (draft.capacity ?? 30) : null });
                  }}
                />
                {draft.mode === 'slot' ? (
                  <Select
                    label={text('step')}
                    hint={text('extraStepHint')}
                    value={draft.stepMinutes === null ? 'week' : String(draft.stepMinutes)}
                    items={[
                      { value: 'week', label: text('stepOfWeek') },
                      ...[5, 10, 15, 20, 30].map((n) => ({
                        value: String(n),
                        label: text('minutesCount', { count: n }),
                      })),
                    ]}
                    onValueChange={(v) => {
                      if (v !== null) change({ stepMinutes: v === 'week' ? null : Number(v) });
                    }}
                  />
                ) : (
                  <NumberInput
                    label={text('capacity')}
                    unit={text('capacityUnit')}
                    min={1}
                    max={300}
                    value={draft.capacity}
                    error={err('capacity')}
                    onValueChange={(v) => {
                      change({ capacity: v });
                    }}
                  />
                )}
              </>
            )}
          </section>
          {!extra && (
            <section className={section} aria-label={text('reason')}>
              <h3 className="m-0 text-heading-xs font-semibold">{text('reason')}</h3>
              <Select
                label={text('reason')}
                hint={closure ? text('closureReasonHint') : text('leaveReasonHint')}
                value={draft.reasonKey}
                items={reasons.map((r) => ({ value: r, label: text(words[r] ?? 'reasonOther') }))}
                onValueChange={(v) => {
                  change({ reasonKey: v });
                }}
              />
              {closure && draft.reasonKey === 'other' && (
                <Input
                  label={text('reasonText')}
                  hint={text('reasonTextHint', { max: REASON_TEXT_MAX })}
                  value={draft.reasonText}
                  error={err('reasonText')}
                  onValueChange={(v) => {
                    change({ reasonText: v });
                  }}
                />
              )}
            </section>
          )}
          <section className={section} aria-label={text('impact')}>
            <h3 className="m-0 text-heading-xs font-semibold">{text('impact')}</h3>
            <ImpactNote
              waiting={problems.size > 0 || preview.isPending}
              impact={impact}
              extra={extra}
              editing={editing !== null}
              timeZone={ctx.timeZone}
            />
          </section>
        </div>
        <DrawerActions className="items-center">
          <span className="flex-1 text-caption text-text-muted">
            {closure ? text('closureFoot') : text('noAutoCancel')}
          </span>
          <Button variant="secondary" onClick={onClose}>
            {text('cancel')}
          </Button>
          <Button variant="primary" loading={busy} onClick={() => void save()}>
            {draft.emergency
              ? text('saveEmergency')
              : text(leave ? 'saveLeave' : extra ? 'saveExtra' : 'saveClosure')}
          </Button>
        </DrawerActions>
      </DrawerContent>
    </Drawer>
  );
}
