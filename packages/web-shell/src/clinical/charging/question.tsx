// The question of «تم اليوم» (slice B-02-08; design/screens/dental-plans/today-bare, today-several,
// today-count, today-count-agreed): what the work is charged as, or how many units of it were done. It
// comes only where the server cannot tell, and nothing is recorded before it is answered.
import { PLAN_LIMITS } from '@shifa/dental-plans';
import { Button, Callout, Combobox, NumberInput, Radio, RadioGroup } from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import { useShell } from '../../providers.tsx';
import { Ask, Line } from '../plans/ask.tsx';
import { treatmentsIn } from '../plans/data.ts';
import { type PlanPatient, usePlanWords } from '../plans/place.ts';
import type { ToothCharge } from '../teeth/command.ts';
import type { AskedCharge } from '../teeth/teeth-view.ts';
import {
  addedBy,
  amountOf,
  chargeOf,
  inOrder,
  keepChosen,
  keyOf,
  lastChosen,
  listed,
  type Option,
  type Place,
  stepsOf,
  type Treatment,
} from './question.ts';
import { type ChargingText, useChargingText } from './words.ts';

interface StepProps {
  words: ReturnType<typeof usePlanWords>;
  text: ChargingText;
  /** Another question follows. */
  isMore: boolean;
  notice: ReactNode;
  onAnswer: (charge: ToothCharge) => void;
  onClose: () => void;
}
const FREE = 'free';

function Units({
  option,
  isOne,
  words,
  text,
  isMore,
  notice,
  onAnswer,
  onClose,
}: StepProps & {
  option: Option;
  /** It is the only question: what it is of was just pressed. */
  isOne: boolean;
}) {
  const { money } = words;
  const planned = option.planned ?? option.count;
  const [units, setUnits] = useState<number | null>(option.count);
  const n = units ?? 0;
  const added = addedBy(option, n);
  const each = option.unitPrice;
  const lineOf = (): string => {
    if (option.inAgreement) {
      if (n > planned) return text('unitsOverAgreed', { count: planned });
      if (n < planned) return text('unitsUnderAgreed', { count: planned - n });
      return text('unitsAllAgreed');
    }
    if (n === planned) {
      const whole = amountOf(option, planned);
      return whole === undefined
        ? text('unitsAsPlanned')
        : text(option.accepted === true ? 'unitsAsAccepted' : 'unitsAsOffered', {
            amount: money(whole),
          });
    }
    if (each === undefined) return text('unitsSamePrice');
    const gap = amountOf(option, Math.abs(n - planned));
    return [
      text(option.accepted === true ? 'unitPriceAccepted' : 'unitPriceOffered', {
        amount: money(each),
      }),
      ...(gap === undefined
        ? []
        : [text(n > planned ? 'unitsMore' : 'unitsLess', { amount: money(gap) })]),
    ].join(' ');
  };
  const okOf = (): string => {
    if (isMore) return text('next');
    if (added.units === 0) return text('saveNothing');
    if (added.amount !== undefined) return text('addAmount', { amount: money(added.amount) });
    return text('addUnits', { count: added.units });
  };
  const about = text(option.accepted === true ? 'unitsAbout' : 'unitsAboutOffered', {
    count: option.count,
    planned: text('units', { count: planned }),
  });
  return (
    <Ask
      title={text('unitsTitle')}
      about={isOne ? about : `${option.name}: ${about}`}
      ok={okOf()}
      off={n < 1}
      text={words.text}
      onClose={onClose}
      onOk={() => {
        onAnswer(chargeOf(option, n));
      }}
    >
      {notice}
      <NumberInput
        label={text('unitsField')}
        min={1}
        max={PLAN_LIMITS.count}
        value={units}
        onValueChange={setUnits}
      />
      {n > 0 && <Line icon="info">{lineOf()}</Line>}
    </Ask>
  );
}

/** «علاج آخر من القائمة»: the whole list, read when it is asked for. */
function Others({
  branchId,
  taken,
  value,
  words,
  text,
  onRead,
  onPick,
  list,
}: {
  branchId: string;
  /** Offered above already. */
  taken: readonly string[];
  value: string | null;
  words: StepProps['words'];
  text: ChargingText;
  list: readonly Treatment[] | null;
  onRead: (list: readonly Treatment[]) => void;
  onPick: (serviceId: string) => void;
}) {
  const { shell } = useShell();
  const [state, setState] = useState<'closed' | 'reading' | 'failed'>('closed');
  if (list !== null) {
    // Who sees prices is offered what has one; the server asks again about one that has none.
    const isPriced = list.some((t) => t.price !== undefined);
    const items = list.filter(
      (t) => !taken.includes(t.serviceId) && (!isPriced || t.price !== undefined),
    );
    return (
      <Combobox
        label={text('otherTreatment')}
        emptyMessage={text('otherNone')}
        value={value}
        items={items.map((t) => ({
          value: t.serviceId,
          label: t.name,
          ...(t.price === undefined ? {} : { description: words.money(t.price) }),
        }))}
        onValueChange={(id) => {
          if (id !== null) onPick(id);
        }}
      />
    );
  }
  const read = async () => {
    setState('reading');
    const all = await treatmentsIn(shell.api, branchId);
    if (all === null) setState('failed');
    else onRead(all);
  };
  return (
    <div className="flex flex-col items-start gap-2">
      <Button size="sm" variant="ghost" loading={state === 'reading'} onClick={() => void read()}>
        {text('otherTreatment')}
      </Button>
      {state === 'failed' && (
        <p role="status" className="m-0 text-caption leading-body text-status-danger-fg">
          {text('otherFailed')}
        </p>
      )}
    </div>
  );
}

function Pick({
  options,
  place,
  branchId,
  words,
  text,
  isMore,
  notice,
  onAnswer,
  onClose,
}: StepProps & {
  options: readonly Option[];
  place: Place;
  branchId: string;
}) {
  const { money } = words;
  const { teeth } = place;
  const [shown] = useState(() => inOrder(options, lastChosen(branchId)));
  const [first] = shown;
  // The only one that fits is proposed; of several none is.
  const [which, setWhich] = useState<string | null>(
    shown.length === 1 && first !== undefined ? keyOf(first) : null,
  );
  const [list, setList] = useState<readonly Treatment[] | null>(null);
  const isPlanned = shown.some((o) => o.planItemId !== null);
  const other = list?.find((t) => t.serviceId === which);
  const chosen = shown.find((o) => keyOf(o) === which);
  const extra = chosen === undefined && other !== undefined ? listed(other, place) : null;
  const added = chosen ? addedBy(chosen, chosen.count) : null;
  const amount = added?.amount ?? extra?.amount;
  const okOf = (): string => {
    if (which === null) return text('pickOne');
    if (isMore) return text('next');
    if (which === FREE) return text('doneFree');
    if (added?.units === 0) return text('saveNothing');
    return amount === undefined ? text('addIt') : text('addAmount', { amount: money(amount) });
  };
  const aboutOf = (): string => {
    if (shown.length === 0) return text('pickAboutNone');
    if (isPlanned) return text(shown.length === 1 ? 'pickAboutPlan' : 'pickAboutPlans');
    return text(shown.length === 1 ? 'pickAboutOne' : 'pickAboutSeveral');
  };
  const nameOf = (o: Option) => (o.amount === undefined ? o.name : `${o.name}، ${money(o.amount)}`);
  const underOf = (o: Option): string | undefined => {
    const parts = [
      ...(o.count > 1 ? [text('units', { count: o.count })] : []),
      ...(o.planName === null ? [] : [text('inPlanNamed', { plan: o.planName })]),
      ...(o.inAgreement ? [text('inAgreementShort')] : []),
      ...(o.accepted === true ? [text('acceptedShort')] : []),
    ];
    return parts.length === 0 ? undefined : parts.join('، ');
  };
  const title =
    teeth.length === 0
      ? text('pickTitleWork')
      : teeth.length === 1
        ? text('pickTitle', { tooth: String(teeth[0]) })
        : text('pickTitleTeeth', { teeth: words.at({ teeth, area: null }) });
  const finish = () => {
    if (which === FREE) onAnswer({ free: true });
    else if (chosen) {
      if (chosen.planItemId === null) keepChosen(branchId, chosen.serviceId);
      onAnswer(chargeOf(chosen));
    } else if (extra) {
      keepChosen(branchId, extra.key);
      onAnswer(extra.charge);
    }
  };
  return (
    <Ask
      title={title}
      about={aboutOf()}
      ok={okOf()}
      off={which === null}
      text={words.text}
      onClose={onClose}
      onOk={finish}
    >
      {notice}
      <RadioGroup label={text('treatment')} value={which} onValueChange={setWhich}>
        {shown.map((o) => (
          <Radio key={keyOf(o)} value={keyOf(o)} description={underOf(o)}>
            {nameOf(o)}
          </Radio>
        ))}
        {extra !== null && (
          <Radio value={extra.key}>
            {extra.amount === undefined ? extra.name : `${extra.name}، ${money(extra.amount)}`}
          </Radio>
        )}
        <Radio value={FREE} description={text('freeText')}>
          {text('free')}
        </Radio>
      </RadioGroup>
      <Others
        branchId={branchId}
        taken={shown.flatMap((o) => (o.planItemId === null ? [o.serviceId] : []))}
        value={extra?.key ?? null}
        {...{ words, text, list }}
        onRead={setList}
        onPick={setWhich}
      />
    </Ask>
  );
}

/** One question after another; what was answered goes together, or nothing is recorded. */
export function ChargeQuestion({
  asked,
  patient,
  branchId,
  onAnswer,
}: {
  asked: AskedCharge;
  patient: Pick<PlanPatient, 'sex'>;
  branchId: string;
  /** Null: the work is not recorded after all. */
  onAnswer: (charges: readonly ToothCharge[] | null) => void;
}) {
  const words = usePlanWords(patient);
  const text = useChargingText(patient.sex);
  const [steps] = useState(() => stepsOf(asked.treatments));
  const [given, setGiven] = useState<readonly ToothCharge[]>([]);
  const step = steps[given.length];
  if (step === undefined) return null;
  const isMore = given.length < steps.length - 1;
  const props: StepProps = {
    ...{ words, text, isMore },
    notice: asked.again && given.length === 0 && (
      <Callout tone="warning">{text('askedAgain')}</Callout>
    ),
    onAnswer: (charge) => {
      const all = [...given, charge];
      if (isMore) setGiven(all);
      else onAnswer(all);
    },
    onClose: () => {
      onAnswer(null);
    },
  };
  if (step.kind === 'units') {
    const { option } = step;
    return <Units key={option.planItemId} option={option} isOne={steps.length === 1} {...props} />;
  }
  const own = step.options.flatMap((o) => o.teeth);
  const teeth = [...new Set(own.length > 0 ? own : asked.teeth.filter((t) => t !== 0))];
  return (
    <Pick
      key="pick"
      options={step.options}
      place={{ teeth, area: asked.area }}
      branchId={branchId}
      {...props}
    />
  );
}
