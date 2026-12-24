// The parts of a bundle over a visit (slice A-08-07; `A08ApplyBundle` states `ready`, `allergy`, `mixed`,
// `already`, `long`; spec A-08 criteria 18, 46): each with its tick and what it would add, what is
// there already struck out, and a drug that meets a recorded allergy asking for a tick of its own.
import { Badge, Checkbox, Icon } from '@shifa/ui';
import type { ReactNode } from 'react';
import { fullDate } from '../../appointments/time.ts';
import { nameOf as diagnosisName } from '../diagnosis/model.ts';
import { alertOf } from '../prescription/checks.ts';
import { drugWords, instructionWords, lineOf, nameOf } from '../prescription/model.ts';
import { useRxText } from '../prescription/text.ts';
import { agentWords, SIDE_WORD, useClinicalText } from '../text.ts';
import {
  meets,
  type PartKey,
  type Plan,
  type PreviewLine,
  type Ticks,
  toggled,
} from './apply-model.ts';
import type { BundlePreview } from './data.ts';
import { isGone } from './model.ts';
import { AFTER_WORD, useTemplateText } from './text.ts';

function Item({
  out = false,
  name,
  sub,
  children,
}: {
  /** Not added: struck out, and its line says why. */
  out?: boolean;
  name: string;
  sub?: string | undefined;
  children?: ReactNode;
}) {
  return (
    <li className="flex min-w-0 flex-col items-start gap-1 text-data leading-body">
      <strong className={out ? 'break-words text-text-muted line-through' : 'break-words'}>
        <bdi>{name}</bdi>
      </strong>
      {sub !== undefined && sub !== '' && <span className="text-text-muted">{sub}</span>}
      {children}
    </li>
  );
}

function LineItem({
  line,
  forced,
  onForce,
}: {
  line: PreviewLine;
  forced: boolean;
  onForce: (on: boolean) => void;
}) {
  const text = useTemplateText();
  const rx = useRxText();
  const clinical = useClinicalText();
  const draft = lineOf(line);
  const name = line.drug === null ? nameOf(draft) : drugWords(line.drug);
  if (line.already) return <Item out name={name} sub={text('alreadyDraft')} />;
  const { safety } = line;
  const alert = alertOf(rx, clinical, draft, safety);
  const met = meets(line);
  return (
    <Item out={met && !forced} name={name} sub={instructionWords(draft)}>
      {isGone(line) && <Badge tone="warning">{text('lineGone')}</Badge>}
      {safety.state === 'related' && (
        <Badge tone="warning">
          {text('allergyRelated', { agents: agentWords(clinical, safety.allergies) })}
        </Badge>
      )}
      {safety.state === 'unchecked' &&
        // The two others are said once, over the parts.
        safety.cause !== 'list_hidden' &&
        safety.cause !== 'allergy_not_recorded' && (
          <Badge tone="neutral">{text('lineUnchecked')}</Badge>
        )}
      {met && alert !== undefined && (
        <div data-testid="bundle-allergy" className="flex w-full flex-col gap-1">
          {/* As every recorded allergy is said, stronger than any other notice. */}
          <div className="flex flex-col gap-1 rounded-input border border-alert-critical-border bg-alert-critical-bg p-4 text-alert-critical-fg">
            <strong className="flex items-start gap-2">
              <Icon name="warning" className="mt-0.5 shrink-0" />
              {alert.title}
            </strong>
            <span className="break-words">
              {alert.text}
              {!forced && ` ${text('allergyLeftOut')}`}
            </span>
          </div>
          <Checkbox checked={forced} onCheckedChange={onForce}>
            {text('allergyForce', { name: nameOf(draft) })}
          </Checkbox>
        </div>
      )}
    </Item>
  );
}

export function PreviewParts({
  preview,
  plan,
  ticks,
  onTicks,
}: {
  preview: BundlePreview;
  plan: Plan;
  ticks: Ticks;
  onTicks: (ticks: Ticks) => void;
}) {
  const text = useTemplateText();
  const clinical = useClinicalText();
  const { diagnoses, lines, advice, followUp, linesLeft } = preview;
  const offered = lines.filter((l) => !l.already).length;
  const some = plan.skipped.length > 0 && offered > plan.skipped.length;

  const bodies: Record<PartKey, { label: string; items: ReactNode; note?: string | undefined }> = {
    diagnoses: {
      label: text('diagnoses'),
      items: diagnoses.map((d) => (
        <Item
          key={d.id}
          out={d.already}
          name={diagnosisName(d)}
          sub={
            d.already
              ? text('alreadyVisit')
              : d.laterality === null
                ? undefined
                : clinical(SIDE_WORD[d.laterality])
          }
        />
      )),
    },
    lines: {
      label: some
        ? text('applyDrugsSome', { count: offered - plan.skipped.length, total: lines.length })
        : text('applyDrugs'),
      items: lines.map((line) => (
        <LineItem
          key={line.id}
          line={line}
          forced={ticks.forced.has(line.id)}
          onForce={(on) => {
            onTicks({ ...ticks, forced: toggled(ticks.forced, line.id, on) });
          }}
        />
      )),
      note: plan.noRoom ? text('applyDrugsRoom', { count: linesLeft }) : undefined,
    },
    advice: {
      label: text('applyAdvice'),
      items: advice !== null && (
        <Item
          out={advice.already}
          name={advice.text}
          sub={advice.already ? text('alreadyPlan') : undefined}
        />
      ),
      note: advice?.fits === false && !advice.already ? text('applyAdviceFull') : undefined,
    },
    followUp: {
      label: text('applyFollowUp'),
      items: followUp !== null && (
        <Item
          name={text(AFTER_WORD[followUp.planned.interval])}
          sub={[
            text('applyFollowUpText'),
            ...(followUp.replaces === null
              ? []
              : [
                  text('applyFollowUpReplaces', {
                    after:
                      followUp.replaces.interval === 'other'
                        ? fullDate(followUp.replaces.date)
                        : text(AFTER_WORD[followUp.replaces.interval]),
                  }),
                ]),
          ].join(' ')}
        />
      ),
    },
  };
  return (
    <div className="flex flex-col divide-y divide-border-default">
      {plan.parts.map(({ key, on, possible }) => {
        const { label, items, note } = bodies[key];
        return (
          <div key={key} role="group" aria-label={label} className="flex flex-col gap-2 py-3">
            <Checkbox
              checked={on}
              disabled={!possible}
              onCheckedChange={(checked) => {
                onTicks({ ...ticks, off: toggled(ticks.off, key, !checked) });
              }}
            >
              <strong className="font-semibold">{label}</strong>
            </Checkbox>
            <ul className="m-0 flex list-none flex-col gap-3 ps-8 pe-0">{items}</ul>
            {note !== undefined && (
              <p className="m-0 ps-8 text-caption leading-body text-status-warning-fg">{note}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
