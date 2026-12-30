// «رد المريض على العرض» (slice B-02-03; spec B-02a criteria 13–16; design/screens/dental-plans/answer,
// answer-minor): what the patient takes, treatment by treatment, then signed on the screen or said
// aloud. A signature stands for what was on the screen: any change asks for it again.
import { isSignature } from '@shifa/dental-plans';
import {
  Button,
  Callout,
  Checkbox,
  Input,
  Radio,
  RadioGroup,
  SegmentedControl,
  Select,
  SignPad,
  type SignPadStroke,
  useToast,
} from '@shifa/ui';
import { useState } from 'react';
import { fullDate } from '../../appointments/time.ts';
import {
  type Asked,
  answersOf,
  type Group,
  leftOf,
  newIn,
  takenIn,
  wholeOf,
} from './answers.ts';
import { Ask, Line, PAIR } from './ask.tsx';
import { type AnyItem, inPhases, leadFirst } from './draft.ts';
import { type PlanWords, phaseWord, sumsOf } from './place.ts';
import { type Said, SaidCallout } from './said.tsx';
import { Sums } from './sums.tsx';
import type { AnswerPage } from './use-plans.ts';

const KIN = ['father', 'mother', 'guardian'] as const;
type Kin = (typeof KIN)[number];
/** The contract's limits. */
const NAME = { min: 2, max: 120 } as const;
const NONE = 'none';

const pointsOf = ({ points }: SignPadStroke): [number, number][] =>
  points.flatMap((x, at) => (at % 2 === 0 ? [[x, points[at + 1] ?? 0] as [number, number]] : []));

export function AnswerDialog({
  page,
  asked,
  isMinor,
  words,
  online,
  onClose,
}: {
  page: AnswerPage;
  asked: Asked;
  /** Under eighteen: a guardian answers. */
  isMinor: boolean;
  words: PlanWords;
  online: boolean;
  onClose: () => void;
}) {
  const { text, money, at } = words;
  // As it was opened: a signature is of these treatments, prices and offer, whatever is read since.
  const [offer] = useState(asked);
  const toast = useToast();
  const phases = inPhases(offer.phases, offer.items);
  const groups = phases.flatMap((p) => p.groups);
  const [taken, setTaken] = useState<readonly string[]>(() => takenIn(groups));
  const [rest, setRest] = useState<'waits' | 'no'>('waits');
  const [how, setHow] = useState<'signed' | 'spoken'>('signed');
  const [ink, setInk] = useState<readonly SignPadStroke[]>([]);
  const [asksGuardian, setAsksGuardian] = useState(isMinor);
  const [who, setWho] = useState('');
  const [kin, setKin] = useState<Kin | null>(null);
  const [said, setSaid] = useState<Said | null>(null);

  const change = () => {
    setInk([]);
    setSaid(null);
  };
  const take = (next: readonly string[]) => {
    change();
    setTaken(next);
  };
  const without = (of: readonly Group[]) =>
    taken.filter((id) => !of.some((g) => g.some((i) => i.id === id)));
  const left = leftOf(groups, taken);
  const refuses = left.length > 0 && rest === 'no';
  const answers = answersOf(groups, taken, refuses);
  // They take back what they accepted, to think about it again.
  const takesBack = taken.length === 0 && takenIn(groups).length > 0;
  const isAny = taken.length > 0 || refuses || takesBack;
  const signs = taken.length > 0 && how === 'signed';
  const isSigned = isSignature(ink.map(pointsOf));
  const name = who.trim();
  const hasGuardian = !asksGuardian || (name.length >= NAME.min && kin !== null);
  const news = newIn(groups, answers);
  const isReady = isAny && news.length > 0 && hasGuardian && (!signs || isSigned);

  const save = async () => {
    setSaid(null);
    const { id, answersVersion, offerNumber, isDesk } = offer;
    const body = {
      ...{ offerNumber, answersVersion, items: isDesk ? news : answers },
      // A refusal needs no hand.
      how: signs ? ('signed' as const) : ('spoken' as const),
      signature: signs ? { strokes: ink.map(({ points }) => ({ points: [...points] })) } : null,
      guardian: asksGuardian && kin !== null ? { name, relation: kin } : null,
    };
    let status = 0;
    const end = await page.write({
      ...{ name: 'answer', planId: id, did: '', what: [id, body] },
      ask: async (api, commandId) => {
        status = 0;
        const answer = await api.POST('/billing/plans/{id}/answers', {
          params: { path: { id } },
          body: { ...body, commandId },
        });
        ({ status } = answer.response);
        return answer;
      },
      ends: ({ code }) => {
        switch (code) {
          case 'stale':
            return text('answerStale');
          case 'offer_changed':
            return text('offerChanged');
          case 'offer_expired':
            return text(isDesk ? 'deskOfferExpired' : 'offerExpired');
          case 'item_done':
            return text('answerDone');
          case 'currency_off':
            return text(isDesk ? 'deskCurrencyOff' : 'currencyOff');
          case 'plan_stopped':
            return text('refusedStopped');
          default:
            return null;
        }
      },
    });
    if (end.kind !== 'said') {
      if (end.kind === 'ok') toast.show({ type: 'success', title: text('answerSaved') });
      onClose();
      return;
    }
    if (end.refused?.reasons.includes('guardian_needed')) setAsksGuardian(true);
    else if (end.refused?.reasons.includes('signature_short')) {
      setSaid({ tone: 'danger', words: text('signatureShort') });
    } else setSaid(status === 503 ? { tone: 'danger', words: text('filesOff') } : end.said);
  };

  const lineOf = (i: AnyItem) => `${i.name}، ${at(i)}`;
  const wayOf = (i: AnyItem) => {
    const best = i.choice?.recommended === true;
    const where = { name: i.name, at: at(i) };
    if (i.net === undefined) return best ? text('choiceItemBestNoPrice', where) : lineOf(i);
    const price = money(i.net);
    return best ? text('choiceItemBest', { ...where, price }) : `${lineOf(i)}: ${price}`;
  };
  const groupRow = (g: Group) => {
    const [one] = g;
    if (one === undefined) return null;
    if (g.length === 1)
      return (
        <div key={one.id} className="flex min-w-0 items-center justify-between gap-3">
          <Checkbox
            checked={taken.includes(one.id)}
            onCheckedChange={(on) => {
              take(on ? [...taken, one.id] : without([g]));
            }}
          >
            {lineOf(one)}
          </Checkbox>
          {one.net && <bdi className="shrink-0 tabular-nums">{money(one.net)}</bdi>}
        </div>
      );
    return (
      <RadioGroup
        key={one.choice?.groupId}
        label={text('chooseOne')}
        value={g.find((i) => taken.includes(i.id))?.id ?? NONE}
        onValueChange={(next) => {
          take([...without([g]), ...(next === NONE ? [] : [next])]);
        }}
      >
        {leadFirst(g).map((i) => (
          <Radio key={i.id} value={i.id}>
            {wayOf(i)}
          </Radio>
        ))}
        <Radio value={NONE}>{text('notChosen')}</Radio>
      </RadioGroup>
    );
  };
  const accepted = offer.items.filter((i) => taken.includes(i.id));
  const sums = sumsOf(accepted);
  return (
    <Ask
      title={text('answerTitle')}
      about={text('answerText')}
      wide
      ok={
        taken.length > 0
          ? text('acceptOk', { count: taken.length })
          : text(refuses ? 'declineOk' : takesBack ? 'takeBackOk' : 'answerNeeds')
      }
      off={!online || !isReady}
      busy={page.busy !== null}
      onOk={() => void save()}
      onClose={onClose}
      text={text}
    >
      <Button
        size="sm"
        className="self-start"
        onClick={() => {
          take(wholeOf(groups));
        }}
      >
        {text('answerAll')}
      </Button>
      {phases.map(({ name: phase, at: place, groups: of }) => {
        const title = phaseWord(text, phase, place);
        const isAll = of.every((g) => g.some((i) => taken.includes(i.id)));
        return (
          <section key={place} aria-label={title} className="flex min-w-0 flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="m-0 text-body leading-heading font-semibold">{title}</h3>
              <Button
                size="sm"
                variant="ghost"
                aria-label={`${text(isAll ? 'phaseNone' : 'phaseAll')}، ${title}`}
                onClick={() => {
                  take([...without(of), ...(isAll ? [] : wholeOf(of))]);
                }}
              >
                {text(isAll ? 'phaseNone' : 'phaseAll')}
              </Button>
            </div>
            {of.map(groupRow)}
          </section>
        );
      })}
      {sums.length > 0 && (
        <Callout title={text('acceptsTitle')}>
          <Sums sums={sums} words={words} isBig={false} />
        </Callout>
      )}
      {left.length > 0 && (
        <RadioGroup
          label={
            taken.length === 0 ? text('nothingYet') : text('restTitle', { count: left.length })
          }
          value={rest}
          onValueChange={(next) => {
            change();
            setRest(next === 'no' ? 'no' : 'waits');
          }}
        >
          <Radio value="waits">{text('restWaits', { date: fullDate(offer.validUntil) })}</Radio>
          <Radio value="no">{text(taken.length === 0 ? 'restNoAll' : 'restNo')}</Radio>
        </RadioGroup>
      )}
      {asksGuardian && isAny && (
        <div className={PAIR}>
          <Input
            label={text('guardianName')}
            required
            maxLength={NAME.max}
            value={who}
            onValueChange={(next) => {
              change();
              setWho(next);
            }}
          />
          <Select
            label={text('guardianKin')}
            required
            items={KIN.map((k) => ({ value: k, label: text(`kin_${k}`) }))}
            value={kin}
            onValueChange={(next) => {
              change();
              setKin(next as Kin | null);
            }}
          />
        </div>
      )}
      {taken.length > 0 && (
        <>
          <Line icon="info">{text('consentLine')}</Line>
          <SegmentedControl
            aria-label={text('howSaid')}
            items={[
              { value: 'signed', label: text('howSigned') },
              { value: 'spoken', label: text('howSpoken') },
            ]}
            value={how}
            onValueChange={(next) => {
              change();
              setHow(next === 'spoken' ? 'spoken' : 'signed');
            }}
          />
          {how === 'signed' ? (
            <>
              <SignPad
                label={text(asksGuardian ? 'signatureGuardian' : 'signaturePatient')}
                value={ink}
                onValueChange={(next) => {
                  setSaid(null);
                  setInk(next);
                }}
              />
              {ink.length > 0 && !isSigned ? (
                <p role="status" className="m-0 text-caption leading-body text-status-danger-fg">
                  {text('signatureShort')}
                </p>
              ) : (
                <Line icon="info">{text('signatureHint')}</Line>
              )}
            </>
          ) : (
            <Line icon="user">{text('spokenLine')}</Line>
          )}
        </>
      )}
      {said !== null && <SaidCallout said={said} />}
    </Ask>
  );
}
