// A doctor's new commission rule on «عمولة الأطباء» (slice A-06-10 checkpoint 4; `A06Commission`;
// criteria 29, 53; gaps 59–62): the percentage of what was collected, from a date (the day the
// doctor joined for a first rule, the month's first day or later for the next), the lab cost off,
// in full or a part; the worked example on 1,000.00 dollars; a later rule says until when the
// current one holds. Rules are never edited or deleted: a newer date replaces one.
import { dec } from '@shifa/money';
import {
  acceptedDecimal,
  Button,
  Callout,
  Card,
  CardBody,
  CardHeader,
  DatePicker,
  DecimalField,
  Radio,
  RadioGroup,
  useToast,
} from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { useShell } from '../../providers.tsx';
import { sendBilling } from '../errors.ts';
import { outOfRange, PCT_RULES } from '../percent.ts';
import { type CommissionDoctor, commissionKey } from '../setup-data.ts';
import { useBillingText } from '../text.ts';
import { dayBefore, dayText, example, type Lab } from './example.ts';

interface Props {
  tenantId: string;
  doctor: CommissionDoctor;
  /** The clinic's today and the first of its month (`YYYY-MM-DD`). */
  today: string;
  monthStart: string;
}

type Field = 'pct' | 'labPct' | 'from';

/** The percentage to send, or null while the field is empty or refused. */
const accepted = (typed: string) => (typed === '' ? null : acceptedDecimal(typed, PCT_RULES));
const equal = (a: string | null, b: string | null) =>
  a !== null && b !== null && dec(a).equals(dec(b));

export function RuleForm({ tenantId, doctor, today, monthStart }: Props) {
  const text = useBillingText();
  const toast = useToast();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const current = doctor.current;
  const min =
    current === null
      ? doctor.joinedAt
      : monthStart > doctor.joinedAt
        ? monthStart
        : doctor.joinedAt;
  const [pctTyped, setPct] = useState(current?.pct ?? '');
  const [from, setFrom] = useState<string | null>(min);
  const [lab, setLab] = useState<Lab>(current?.lab ?? 'off');
  const [labPctTyped, setLabPct] = useState(current?.labPct ?? '50');
  const pct = accepted(pctTyped);
  const labPct = accepted(labPctTyped);
  const [fields, setFields] = useState<Map<Field, string>>(new Map());
  const [notice, setNotice] = useState<ReactNode>(null);
  const [busy, setBusy] = useState(false);
  const touched = () => {
    setFields(new Map());
    setNotice(null);
  };
  const rangeError = text('rulePctError', { min: 0, max: 100 });
  const pctError = outOfRange(pctTyped, PCT_RULES) ? rangeError : fields.get('pct');
  const labError = outOfRange(labPctTyped, PCT_RULES) ? rangeError : fields.get('labPct');
  const same =
    current !== null &&
    equal(pct, current.pct) &&
    lab === current.lab &&
    (lab !== 'percent' || equal(labPct, current.labPct));
  const valid = pct !== null && from !== null && (lab !== 'percent' || labPct !== null);
  const shown = example(pct, lab, labPct);
  const labWords = (l: Lab, p: string | null) =>
    l === 'off'
      ? text('labOffShort')
      : l === 'full'
        ? text('labFullShort')
        : text('labPartShort', { pct: p ?? '' });

  async function save(): Promise<void> {
    if (!valid) return;
    setBusy(true);
    const outcome = await sendBilling(() =>
      shell.api.POST('/billing/commission-rules', {
        body: {
          memberId: doctor.memberId,
          pct,
          effectiveFrom: from,
          lab,
          ...(lab === 'percent' && labPct !== null ? { labPct } : {}),
        },
      }),
    );
    setBusy(false);
    if (outcome.ok) {
      toast.show({ type: 'success', title: text('ruleSaved') });
      queryClient.setQueryData<CommissionDoctor[]>(commissionKey(tenantId), (list) =>
        list?.map((d) => (d.memberId === outcome.data.memberId ? outcome.data : d)),
      );
      return;
    }
    const f = outcome.failure;
    if (f.kind === 'offline') {
      setNotice(
        <Callout tone="warning" icon="wifi-slash" title={text('offlineSaveTitle')}>
          {text('offlineSaveText')}
        </Callout>,
      );
      return;
    }
    const words: Record<string, [Field, string]> = {
      pct_range: ['pct', rangeError],
      lab_pct_range: ['labPct', rangeError],
      before_month_start: ['from', text('ruleBeforeMonth', { date: dayText(monthStart) })],
      rule_date_taken: ['from', text('ruleDateTaken')],
    };
    const hit = f.reason === null ? undefined : words[f.reason];
    if (hit) {
      setFields(new Map([hit]));
      return;
    }
    setNotice(
      <Callout
        tone="danger"
        title={f.reason === 'not_a_doctor' ? text('ruleNotDoctor') : text('saveFailed')}
      >
        {null}
      </Callout>,
    );
  }

  const later = current !== null && from !== null && from > today && pct !== null;
  return (
    <section data-testid="commission-form" aria-label={doctor.name}>
      <Card>
        <CardHeader
          headingLevel={2}
          title={text(current === null ? 'ruleFormNew' : 'ruleFormNext', { name: doctor.name })}
          description={
            current === null
              ? text('ruleFormNoneSub')
              : text('ruleFormCurrentSub', {
                  pct: current.pct,
                  date: dayText(current.effectiveFrom),
                  lab: labWords(current.lab, current.labPct),
                })
          }
        />
        <CardBody>
          <form
            noValidate
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            {notice}
            <DecimalField
              {...PCT_RULES}
              label={text('rulePct')}
              unit={text('unitPct')}
              value={pctTyped}
              hint={text('rulePctHint')}
              error={pctError}
              onValueChange={(typed) => {
                setPct(typed);
                touched();
              }}
            />
            <DatePicker
              label={text('ruleFrom2')}
              value={from}
              min={min}
              error={fields.get('from')}
              onValueChange={(v) => {
                setFrom(v);
                touched();
              }}
            />
            {/* The rule for the date stays in sight: the field's own hint gives way to the date. */}
            <p className="m-0 -mt-2 text-caption text-text-muted">
              {text(current === null ? 'ruleFromJoin' : 'ruleFromMonth')}
            </p>
            <RadioGroup
              label={text('ruleLab')}
              value={lab}
              onValueChange={(v) => {
                setLab(v === 'full' || v === 'percent' ? v : 'off');
                touched();
              }}
            >
              <Radio value="off">{text('ruleLabOff')}</Radio>
              <Radio value="full">{text('ruleLabFull')}</Radio>
              <Radio value="percent">{text('ruleLabPart')}</Radio>
            </RadioGroup>
            {lab === 'percent' && (
              <DecimalField
                {...PCT_RULES}
                label={text('ruleLabPct')}
                unit={text('ruleLabPctUnit')}
                value={labPctTyped}
                error={labError}
                onValueChange={(typed) => {
                  setLabPct(typed);
                  touched();
                }}
              />
            )}
            <dl className="m-0 flex flex-col gap-1 rounded-control bg-bg-app p-3 text-data">
              <div className="flex flex-wrap justify-between gap-x-4">
                <dt>{text('exampleCollected')}</dt>
                <dd className="m-0 font-semibold tabular-nums">
                  {text('exampleAmount', { amount: example('0', 'off', null)?.collected ?? '' })}
                </dd>
              </div>
              {typeof shown?.labCost === 'string' && (
                <div className="flex flex-wrap justify-between gap-x-4">
                  <dt>{text('exampleLab')}</dt>
                  <dd className="m-0 font-semibold tabular-nums">
                    {text('exampleAmount', { amount: shown.labCost })}
                  </dd>
                </div>
              )}
              <div className="flex flex-wrap justify-between gap-x-4">
                <dt>{text('exampleShare')}</dt>
                <dd className="m-0 font-semibold tabular-nums">
                  {shown === null
                    ? text('exampleAfterPct')
                    : lab === 'off'
                      ? text('exampleAmount', { amount: shown.share })
                      : text('exampleShareOf', {
                          amount: shown.share,
                          pct: pct ?? '',
                          base: shown.base,
                        })}
                </dd>
              </div>
            </dl>
            {later && (
              <p className="m-0 text-caption text-text-muted">
                {text('ruleUntil', {
                  old: current.pct,
                  end: dayText(dayBefore(from)),
                  pct,
                })}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <Button type="submit" disabled={!valid || same || busy}>
                {text('ruleSave')}
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>
    </section>
  );
}
