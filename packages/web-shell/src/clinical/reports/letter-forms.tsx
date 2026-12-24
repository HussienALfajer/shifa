// «تقرير طبي» and «رسالة إحالة» (slice A-08-07; `A08Report` states `report`, `referral`, `noInfo`,
// `missing`; spec A-08 criteria 19, 47): what the visit has goes into a field by a press and is then
// edited there; the chart is not changed. A letter that leaves out a recorded allergy says so in
// the way every allergy is said.
import { Button, Callout, Icon } from '@shifa/ui';
import { inOneLine } from './model.ts';
import { AddresseeField, ChartNow, type FormProps, LongField, TakeChips } from './parts.tsx';
import { useReportText } from './text.ts';
import { type Issuing, omittedOf } from './use-report-draft.ts';

export function MedicalReportForm(form: FormProps) {
  const text = useReportText();
  return (
    <>
      <AddresseeField {...form} linkId="addressee" label={text('addressee')} required />
      <TakeChips
        {...form}
        fields={[
          { part: 'history', linkId: 'history' },
          { part: 'findings', linkId: 'findings' },
          { part: 'diagnosis', linkId: 'diagnosis' },
          { part: 'recommendation', linkId: 'recommendation' },
        ]}
      />
      <LongField {...form} linkId="history" label={text('history')} />
      <LongField {...form} linkId="findings" label={text('findings')} />
      <LongField {...form} linkId="diagnosis" label={text('diagnosis')} rows={2} />
      <LongField {...form} linkId="recommendation" label={text('recommendation')} rows={2} />
      <LongField {...form} linkId="closing" label={text('closing')} rows={2} />
    </>
  );
}

function AllergyNotices({ read, view, locked, set, issuing }: FormProps & { issuing: Issuing }) {
  const text = useReportText();
  const { sex } = read.patient;
  const { prefill } = view.draft;
  const omitted = omittedOf(view);
  const take = () => {
    set({ allergies: prefill.allergiesText });
    issuing.readAllergies();
  };
  if (issuing.allergiesChanged)
    return (
      <div
        role="alert"
        data-testid="allergy-changed"
        className="flex flex-col gap-3 rounded-input border border-alert-critical-border bg-alert-critical-bg p-4 text-data leading-body text-alert-critical-fg"
      >
        <strong className="flex items-start gap-2">
          <Icon name="warning" className="mt-0.5 shrink-0" />
          {text('allergyChangedTitle', { sex })}
        </strong>
        <span className="break-words">
          {text('allergyChangedText', { words: inOneLine(prefill.allergiesText) })}
        </span>
        <span className="flex flex-wrap gap-2">
          <Button variant="primary" disabled={locked} onClick={take}>
            {text('takeFromChart')}
          </Button>
          <Button disabled={locked} onClick={issuing.readAllergies}>
            {text('allergyChangedKeep')}
          </Button>
        </span>
      </div>
    );
  if (omitted.length > 0)
    return (
      <div
        role="alert"
        data-testid="allergy-omitted"
        className="flex flex-col gap-3 rounded-input border border-alert-critical-border bg-alert-critical-bg p-4 text-data leading-body text-alert-critical-fg"
      >
        <strong className="flex items-start gap-2">
          <Icon name="warning" className="mt-0.5 shrink-0" />
          {text('allergyOmittedTitle', { agents: omitted.join('، ') })}
        </strong>
        <span className="break-words">
          {text('allergyOmittedText', {
            sex,
            words: prefill.allergies
              .filter((a) => omitted.includes(a.agent))
              .map((a) => a.text)
              .join('، '),
          })}
        </span>
        <span>
          <Button disabled={locked} onClick={take}>
            {text('allergyBack')}
          </Button>
        </span>
      </div>
    );
  if (prefill.allergyState === 'not_recorded')
    return (
      <Callout
        tone="warning"
        data-testid="allergy-unknown"
        title={text('allergyUnknownTitle', { sex })}
      >
        {text('allergyUnknownText', { sex })}
      </Callout>
    );
  return null;
}

/** A field that starts as the chart has it, and what the chart has once they differ. */
function FromChart({
  linkId,
  label,
  words,
  onTake,
  quiet = false,
  required = false,
  ...form
}: FormProps & {
  linkId: string;
  label: string;
  words: string;
  onTake?: () => void;
  /** A notice above says it already. */
  quiet?: boolean;
  required?: boolean;
}) {
  const { view, set, locked } = form;
  const same = inOneLine(view.answers[linkId] ?? '') === inOneLine(words);
  return (
    <div className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-col gap-1">
      <LongField {...form} linkId={linkId} label={label} rows={4} required={required} />
      {!same && !quiet && (
        <ChartNow
          words={inOneLine(words)}
          locked={locked}
          onTake={() => {
            set({ [linkId]: words });
            onTake?.();
          }}
        />
      )}
    </div>
  );
}

export function ReferralForm({ issuing, ...form }: FormProps & { issuing: Issuing }) {
  const text = useReportText();
  const { view } = form;
  const { prefill } = view.draft;
  // Written and emptied: one not written yet is only among what is missing.
  const erased = view.answers['reason']?.trim() === '';
  return (
    <>
      <AddresseeField {...form} linkId="addressee" label={text('referTo')} required />
      <LongField
        {...form}
        linkId="reason"
        label={text('reason')}
        rows={2}
        required
        error={erased ? text('reasonMissing') : undefined}
      />
      <TakeChips
        {...form}
        fields={[
          { part: 'history', linkId: 'summary' },
          { part: 'findings', linkId: 'summary' },
          { part: 'diagnosis', linkId: 'summary' },
        ]}
      />
      <LongField {...form} linkId="summary" label={text('summary')} />
      <AllergyNotices {...form} issuing={issuing} />
      <div className="flex flex-wrap items-start gap-4">
        <FromChart
          {...form}
          linkId="medications"
          label={text('medications')}
          words={prefill.medicationsText}
        />
        <FromChart
          {...form}
          linkId="allergies"
          label={text('allergies')}
          words={prefill.allergiesText}
          onTake={issuing.readAllergies}
          quiet={issuing.allergiesChanged || omittedOf(view).length > 0}
          required
        />
      </div>
      <p className="m-0 text-caption leading-body text-text-muted">{text('fromChartText')}</p>
      <LongField {...form} linkId="closing" label={text('closing')} rows={2} />
    </>
  );
}
