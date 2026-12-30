// «إيقاف الخطة» (slice B-02-03; spec B-02a criterion 10; design/screens/dental-plans/stop-light): the whole
// of it, or some of its treatments, with why. Nothing is charged from a plan yet, so no invoice changes.
import { Checkbox, Input, Select, useToast } from '@shifa/ui';
import { useState } from 'react';
import { Ask, Line } from './ask.tsx';
import type { Plan } from './draft.ts';
import type { PlanWords } from './place.ts';
import { type Said, SaidCallout } from './said.tsx';
import type { PlansPage } from './use-plans.ts';

const REASONS = ['travelled', 'changed', 'impossible', 'other'] as const;
type Reason = (typeof REASONS)[number];
/** The contract's limit. */
const REASON_MAX = 500;

export function StopDialog({
  page,
  plan,
  words: { text, at },
  online,
  onClose,
}: {
  page: PlansPage;
  plan: Plan;
  words: PlanWords;
  online: boolean;
  onClose: () => void;
}) {
  const toast = useToast();
  // A draft that was never offered stops as one.
  // What the patient refused is not going on: there is nothing of it to stop.
  const left =
    plan.offer === null
      ? []
      : plan.items.filter((i) => i.allowed.includes('stop') && i.state !== 'declined');
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());
  const [reason, setReason] = useState<Reason | null>(null);
  const [own, setOwn] = useState('');
  const [said, setSaid] = useState<Said | null>(null);
  const chosen = left.filter((i) => !off.has(i.id));
  const isWhole = off.size === 0;
  const why = reason === null ? '' : reason === 'other' ? own.trim() : text(`stop_${reason}`);
  const count = chosen.length;

  const stop = async () => {
    setSaid(null);
    const { id, version } = plan;
    const items = isWhole ? undefined : chosen.map((i) => i.id);
    const end = await page.write({
      ...{ name: 'stop', planId: id, did: text('didStop'), what: [id, version, why, items] },
      ask: (api, commandId) =>
        api.POST('/clinical/plans/{id}/stop', {
          params: { path: { id } },
          body: {
            ...{ commandId, expectVersion: version, reason: why },
            ...(items === undefined ? {} : { items }),
          },
        }),
      ends: ({ code }) => (code === 'item_done' ? text('itemDone') : null),
    });
    if (end.kind === 'said') {
      setSaid(end.said);
      return;
    }
    if (end.kind === 'ok') {
      page.stopEditing();
      toast.show({
        type: 'success',
        title: isWhole ? text('stopped') : text('stoppedItem', { count }),
      });
    }
    onClose();
  };
  return (
    <Ask
      title={text('stopTitle')}
      about={text('stopText')}
      ok={isWhole ? text('stopPlan') : text('stopItemOk', { count })}
      off={!online || why === '' || (!isWhole && count === 0)}
      danger
      busy={page.busy !== null}
      onOk={() => void stop()}
      onClose={onClose}
      text={text}
    >
      {left.length > 1 && (
        <fieldset className="m-0 flex min-w-0 flex-col border-0 p-0">
          <legend className="p-0 text-body leading-heading font-medium">{text('stopWhich')}</legend>
          {left.map((i) => (
            <Checkbox
              key={i.id}
              checked={!off.has(i.id)}
              onCheckedChange={(on) => {
                const next = new Set(off);
                if (on) next.delete(i.id);
                else next.add(i.id);
                setSaid(null);
                setOff(next);
              }}
            >
              {`${i.name}، ${at(i)}`}
            </Checkbox>
          ))}
        </fieldset>
      )}
      <Select
        label={text('reason')}
        required
        items={REASONS.map((r) => ({ value: r, label: text(`stop_${r}`) }))}
        value={reason}
        onValueChange={(next) => {
          setSaid(null);
          setReason(next as Reason | null);
        }}
      />
      {reason === 'other' && (
        <Input
          label={text('stopOther')}
          required
          dir="auto"
          maxLength={REASON_MAX}
          value={own}
          onValueChange={(next) => {
            setSaid(null);
            setOwn(next);
          }}
        />
      )}
      <Line icon="info">
        {isWhole
          ? text('stopLine', { count: (plan.offer === null ? plan.items : left).length })
          : text('stopItemLine', { count })}
      </Line>
      {plan.items.some((i) => i.state === 'done') && <Line icon="check">{text('stopDone')}</Line>}
      {said !== null && <SaidCallout said={said} />}
    </Ask>
  );
}
