// «إجازة مرضية» (slice A-08-07; `A08Report` states `leave`, `backdated`, `overlap`; spec A-08 criteria
// 20, 48): its days first, said as a span with the first day after it, and what to know of them. The
// diagnosis is printed only when the doctor ticks it, for an employer reads this paper.

import { leaveOf, reportProblem } from '@shifa/clinical-templates/report';
import { REPORT_RULES } from '@shifa/contracts';
import { Callout, Checkbox, DatePicker, NumberInput, ToggleChip } from '@shifa/ui';
import { fullDate } from '../../appointments/time.ts';
import { numberWords } from '../documents/text.ts';
import { listOf } from './model.ts';
import { AddresseeField, Chips, type FormProps, LongField } from './parts.tsx';
import { useReportText } from './text.ts';

const LENGTHS = [1, 2, 3, 5, 7, 14] as const;

function Overlaps({ read, view }: FormProps) {
  const text = useReportText();
  const { overlaps } = view.draft;
  if (overlaps.length === 0) return null;
  return (
    <Callout
      tone="info"
      data-testid="leave-overlap"
      title={text('overlapTitle', { sex: read.patient.sex })}
    >
      {overlaps.map((o) => (
        <span key={o.documentId} className="block">
          {text('overlapRow', {
            number: numberWords(o.number),
            doctor: o.doctorName,
            from: fullDate(o.from),
            to: fullDate(o.to),
          })}
        </span>
      ))}
      {text('overlapText')}
    </Callout>
  );
}

export function LeaveForm(form: FormProps) {
  const text = useReportText();
  const { read, view, locked, set } = form;
  const { answers, draft } = view;
  const days = Number(answers['leave_days'] ?? '');
  const leave = leaveOf(listOf(answers));
  const { diagnosesText } = draft.prefill;
  const printed = (answers['diagnosis'] ?? '').trim();
  const diagnosis = printed === '' ? diagnosesText : printed;
  const fits = reportProblem(draft.template, { linkId: 'diagnosis', text: diagnosis }) === null;
  const today = read.page.issuedOn;
  return (
    <>
      <Chips label={text('leaveLengths')}>
        {LENGTHS.map((count) => (
          <ToggleChip
            key={count}
            pressed={days === count}
            disabled={locked}
            onClick={() => {
              set({ leave_days: String(count) });
            }}
          >
            {text('leaveDays', { count })}
          </ToggleChip>
        ))}
      </Chips>
      <div className="flex flex-wrap items-start gap-4">
        <DatePicker
          label={text('leaveStart')}
          required
          disabled={locked}
          value={answers['leave_start'] === '' ? null : (answers['leave_start'] ?? null)}
          error={(answers['leave_start'] ?? '') === '' ? text('leaveStartMissing') : undefined}
          onValueChange={(value) => {
            set({ leave_start: value ?? '' });
          }}
        />
        <NumberInput
          className="w-(--shifa-width-37-5)"
          label={text('leaveCount')}
          required
          disabled={locked}
          value={days === 0 ? null : days}
          min={REPORT_RULES.daysMin}
          max={REPORT_RULES.daysMax}
          incrementLabel={text('leaveMore')}
          decrementLabel={text('leaveLess')}
          onValueChange={(value) => {
            set({ leave_days: value === null ? '' : String(value) });
          }}
        />
      </div>
      {leave !== null && (
        <p data-testid="leave-span" className="m-0 text-data leading-body font-semibold">
          {text('leaveSpan', {
            from: fullDate(leave.from),
            to: fullDate(leave.to),
            after: fullDate(leave.firstDayAfter),
          })}
        </p>
      )}
      {leave !== null && leave.from < today && (
        <Callout tone="warning" data-testid="leave-backdated" title={text('backdatedTitle')}>
          {text('backdatedText', { date: fullDate(today) })}
        </Callout>
      )}
      <Overlaps {...form} />
      <AddresseeField {...form} linkId="employer" label={text('employer')} />
      <LongField {...form} linkId="reason" label={text('reasonOptional')} rows={2} />
      {diagnosis !== '' && fits && (
        <Checkbox
          checked={printed !== ''}
          disabled={locked}
          description={text('printDiagnosisText')}
          onCheckedChange={(on) => {
            set({ diagnosis: on ? diagnosesText : '' });
          }}
        >
          {text('printDiagnosis', { diagnosis })}
        </Checkbox>
      )}
      <LongField {...form} linkId="closing" label={text('closing')} rows={2} />
    </>
  );
}
