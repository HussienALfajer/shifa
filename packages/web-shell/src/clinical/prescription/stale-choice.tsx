// «أيّ نسخة تُبقي؟» (slice A-08-06; `A08Prescription` state `stale`; spec A-08 criterion 5): the draft was
// saved on another device over what is typed here. Both stand side by side, whole, and nothing is
// lost before the doctor picks one, or joins them.
import { PRESCRIPTION_RULES } from '@shifa/contracts';
import { Badge, Button, cn } from '@shifa/ui';
import { useId } from 'react';
import type { Visit } from '../data.ts';
import { Nothing, Panel } from '../panel.tsx';
import { momentOn } from '../text.ts';
import type { DraftSaver, DraftView } from './draft-saver.ts';
import {
  compare,
  type Difference,
  type DraftLine,
  drugWords,
  instructionWords,
  merged,
  missingOf,
  type Side,
} from './model.ts';
import { missingWords, type RxText, useRxText } from './text.ts';

function Tag({ difference, mine }: { difference: Difference; mine: boolean }) {
  const text = useRxText();
  if (difference === 'same') return null;
  if (difference === 'differs') return <Badge tone="warning">{text('staleDiffers')}</Badge>;
  return <Badge tone="info">{text(mine ? 'staleOnlyMine' : 'staleOnlySaved')}</Badge>;
}

const said = (text: RxText, line: DraftLine) => {
  const missing = missingOf(line);
  const words = missing.length > 0 ? missingWords(text, missing) : instructionWords(line);
  return line.note.trim() === '' ? words : `${words} · ${line.note.trim()}`;
};

function Version({ title, side, mine }: { title: string; side: Side; mine: boolean }) {
  const text = useRxText();
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      data-testid={mine ? 'stale-mine' : 'stale-saved'}
      className={cn(
        'flex min-w-0 flex-col rounded-control border p-3',
        mine ? 'border-brand-accent bg-bg-surface-raised' : 'border-border-strong',
      )}
    >
      <h3 id={id} className="m-0 pb-2 text-caption leading-heading font-semibold text-text-muted">
        {title}
      </h3>
      {side.lines.length === 0 && <Nothing>{text('staleNothing')}</Nothing>}
      <ul className="m-0 flex list-none flex-col p-0">
        {side.lines.map(({ line, difference }) => (
          <li
            key={line.id}
            className="flex flex-col gap-1 border-t border-border-default py-2 text-data leading-body"
          >
            <span className="flex flex-wrap items-center gap-2">
              <b className="font-semibold">
                {line.drug === null ? line.free?.name : drugWords(line.drug)}
              </b>
              <Tag difference={difference} mine={mine} />
            </span>
            <span>{said(text, line)}</span>
          </li>
        ))}
        {side.advice !== '' && (
          <li className="flex flex-col gap-1 border-t border-border-default py-2 text-data leading-body">
            <span className="flex flex-wrap items-center gap-2">
              <b className="font-semibold">{text('staleAdvice')}</b>
              {side.adviceDiffers && <Tag difference="differs" mine={mine} />}
            </span>
            <span dir="auto" className="break-words whitespace-pre-wrap">
              {side.advice}
            </span>
          </li>
        )}
      </ul>
    </section>
  );
}

export function StaleChoice({
  visit,
  saver,
  view,
  theirs,
}: {
  visit: Visit;
  saver: DraftSaver;
  view: DraftView;
  theirs: NonNullable<DraftView['theirs']>;
}) {
  const text = useRxText();
  const sides = compare(view, theirs.content);
  const max = PRESCRIPTION_RULES.linesMax;
  const fits = merged(view, theirs.content).lines.length <= max;
  const reordered =
    [sides.mine, sides.theirs].every((s) => s.lines.every((l) => l.difference === 'same')) &&
    !sides.mine.adviceDiffers;
  return (
    <Panel data-testid="rx-stale" title={text('staleTitle')} caption={text('staleText')}>
      {reordered && <Nothing>{text('staleOrder')}</Nothing>}
      <div className="grid gap-3 md:grid-cols-2">
        <Version mine title={text('staleMine')} side={sides.mine} />
        <Version
          mine={false}
          title={text('staleSaved', { time: momentOn(theirs.at, visit) })}
          side={sides.theirs}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="primary"
          onClick={() => {
            saver.keepMine();
          }}
        >
          {text('staleKeepMine')}
        </Button>
        <Button
          onClick={() => {
            saver.keepSaved();
          }}
        >
          {text('staleKeepSaved')}
        </Button>
        <Button
          startIcon="plus"
          disabled={!fits}
          onClick={() => {
            saver.merge();
          }}
        >
          {text('staleMerge')}
        </Button>
      </div>
      <p className="m-0 text-caption leading-body text-text-muted">
        {fits ? text('staleMergeText') : text('staleMergeFull', { max })}
      </p>
    </Panel>
  );
}
