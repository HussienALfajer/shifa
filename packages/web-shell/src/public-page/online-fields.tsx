// The fields of a doctor's online rules (slice A-11a-03; `A11Online`, approved 2026-12-24): the types,
// what a patient brings, how a booking is confirmed, the times and the limit, then all of it in words.
import { ONLINE_RULES, PUBLIC_RULES } from '@shifa/contracts';
import { Callout, Checkbox, cn, Input, NumberInput, Radio, RadioGroup } from '@shifa/ui';
import type { ReactNode } from 'react';
import { Nothing } from '../clinical/panel.tsx';
import type { OnlineRule } from './data.ts';
import {
  fieldsOf,
  isSound,
  type OnlineDraft,
  type OnlineProblems,
  summaryOf,
} from './online-draft.ts';
import { usePublicPageText } from './text.ts';

/** How long the clinic has to answer a request (spec A-11a gap 26). */
const ANSWER_HOURS = 24;
const PROBLEM = {
  link: 'onlineBringLink',
  number: 'onlineBringNumber',
  too_long: 'onlineBringLong',
} as const;

function Part({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <h3 className="m-0 text-data leading-body font-semibold">{title}</h3>
      {note !== undefined && (
        <p className="m-0 text-caption leading-body text-text-muted">{note}</p>
      )}
      {children}
    </div>
  );
}

const GRID = 'grid grid-cols-1 items-start gap-x-4 gap-y-3 sm:grid-cols-2 xl:grid-cols-3';

export function OnlineFields({
  rule,
  draft,
  problems,
  locked,
  writesBring,
  onChange,
}: {
  rule: OnlineRule;
  draft: OnlineDraft;
  problems: OnlineProblems;
  locked: boolean;
  /** Not a doctor alone: the text is one for every doctor who offers the type. */
  writesBring: boolean;
  onChange: (next: Partial<OnlineDraft>) => void;
}) {
  const text = usePublicPageText();
  const slots = rule.modes.includes('slots');
  const chosen = rule.types.filter((t) => draft.typeIds.includes(t.id));
  const steps = { decrementLabel: text('less'), incrementLabel: text('more'), disabled: locked };
  const hours = (max: number) => text('onlineHoursError', { min: 0, max });
  return (
    <>
      <Part title={text('onlineTypes')}>
        {rule.types.length === 0 ? (
          <Nothing>{text('onlineNoTypes')}</Nothing>
        ) : (
          <div className={GRID}>
            {rule.types.map((type) => (
              <Checkbox
                key={type.id}
                checked={draft.typeIds.includes(type.id)}
                onCheckedChange={(on) => {
                  onChange({
                    typeIds: on
                      ? [...draft.typeIds, type.id]
                      : draft.typeIds.filter((id) => id !== type.id),
                  });
                }}
                description={slots ? text('onlineMinutes', { count: type.minutes }) : undefined}
                disabled={locked}
              >
                {type.name}
              </Checkbox>
            ))}
          </div>
        )}
        {problems.type && rule.types.length > 0 && (
          <span role="alert" className="text-caption leading-body text-status-danger-fg">
            {text('onlineNoType')}
          </span>
        )}
      </Part>
      {chosen.length > 0 && (
        <Part
          title={text('onlineBring')}
          note={text(writesBring ? 'onlineBringText' : 'onlineBringRead')}
        >
          <div className={GRID}>
            {chosen.map((type) => {
              const problem = problems.bring[type.id];
              return writesBring ? (
                <Input
                  key={type.id}
                  label={type.name}
                  value={draft.bring[type.id] ?? ''}
                  onValueChange={(words) => {
                    onChange({ bring: { ...draft.bring, [type.id]: words } });
                  }}
                  placeholder={text('onlineBringHint')}
                  error={
                    problem === undefined
                      ? undefined
                      : text(PROBLEM[problem], { max: PUBLIC_RULES.bringMax })
                  }
                  disabled={locked}
                />
              ) : (
                <div key={type.id} className="flex min-w-0 flex-col text-data leading-body">
                  <span className="text-caption leading-body text-text-muted">{type.name}</span>
                  <span className="break-words">{type.bring ?? text('onlineBringNone')}</span>
                </div>
              );
            })}
          </div>
        </Part>
      )}
      <Part title={text(slots ? 'onlineConfirm' : 'onlineConfirmQueue')}>
        <RadioGroup
          label={text('onlineConfirmLabel')}
          value={draft.approval ? 'ask' : 'now'}
          onValueChange={(value) => {
            onChange({ approval: value === 'ask' });
          }}
          disabled={locked}
        >
          <Radio value="now" description={text(slots ? 'onlineNowText' : 'onlineNowQueueText')}>
            {text('onlineNow')}
          </Radio>
          <Radio
            value="ask"
            description={
              slots
                ? text('onlineAskText', {
                    answer: ANSWER_HOURS,
                    ahead: ONLINE_RULES.approvalAheadHours,
                  })
                : text('onlineAskQueueText')
            }
          >
            {text('onlineAsk')}
          </Radio>
        </RadioGroup>
      </Part>
      <div className={GRID}>
        {slots && (
          <>
            <NumberInput
              {...steps}
              label={text('onlineAhead')}
              value={draft.daysAhead}
              onValueChange={(daysAhead) => {
                onChange({ daysAhead });
              }}
              min={ONLINE_RULES.daysAheadMin}
              max={ONLINE_RULES.daysAheadMax}
              unit={text('onlineAheadUnit')}
              error={
                problems.ahead
                  ? text('onlineAheadError', {
                      min: ONLINE_RULES.daysAheadMin,
                      max: ONLINE_RULES.daysAheadMax,
                    })
                  : undefined
              }
            />
            <NumberInput
              {...steps}
              label={text('onlineNotice')}
              value={draft.noticeHours}
              onValueChange={(noticeHours) => {
                onChange({ noticeHours });
              }}
              min={0}
              max={ONLINE_RULES.noticeHoursMax}
              unit={text('onlineHourUnit')}
              hint={text('onlineNoticeHint')}
              error={problems.notice ? hours(ONLINE_RULES.noticeHoursMax) : undefined}
            />
            <NumberInput
              {...steps}
              label={text('onlineDeadline')}
              value={draft.deadlineHours}
              onValueChange={(deadlineHours) => {
                onChange({ deadlineHours });
              }}
              min={0}
              max={ONLINE_RULES.deadlineHoursMax}
              unit={text('onlineHourUnit')}
              error={problems.deadline ? hours(ONLINE_RULES.deadlineHoursMax) : undefined}
            />
          </>
        )}
        <div className={cn('flex min-w-0 flex-col gap-3', !slots && 'col-span-full')}>
          <Checkbox
            checked={draft.capped}
            onCheckedChange={(capped) => {
              onChange({ capped });
            }}
            disabled={locked}
          >
            {text('onlineCap')}
          </Checkbox>
          {draft.capped && (
            <NumberInput
              {...steps}
              label={text('onlineCapLabel')}
              value={draft.cap}
              onValueChange={(cap) => {
                onChange({ cap });
              }}
              min={1}
              max={ONLINE_RULES.maxPerShiftMax}
              unit={text('onlineCapUnit')}
              error={
                problems.cap
                  ? text('onlineCapError', { min: 1, max: ONLINE_RULES.maxPerShiftMax })
                  : undefined
              }
            />
          )}
        </div>
      </div>
      {isSound(problems) && (
        <Callout tone="info" icon="eye" title={text('onlineSummary')}>
          {summaryOf(text, rule, fieldsOf(rule, draft))}
        </Callout>
      )}
    </>
  );
}
