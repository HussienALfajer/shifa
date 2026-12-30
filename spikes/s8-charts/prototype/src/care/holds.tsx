// One line of the file on the page before the work: whose word it is, and what to check.
import { Badge } from '@shifa/ui';
import { Line } from '../plans/frame.tsx';
import type { Op } from './before.tsx';
import { chipOf } from './chips.tsx';
import { InrBox } from './inr.tsx';
import { type FileItem, type Inr, lineOf, RISKS, SECTION } from './model.ts';

export function Holds({
  item,
  denied,
  op,
  inr,
  onInr,
}: {
  item: FileItem;
  /** The day the patient said no to it. */
  denied: string | undefined;
  op: Op;
  inr: Inr | undefined;
  onInr: (i: Inr) => void;
}) {
  const risk = item.risk ? RISKS[item.risk] : undefined;
  return (
    <li className="c-held">
      <div className="b2-between">
        <div className="b2-what">
          <b>{lineOf(item)}</b>
          <span className="text-caption text-text-muted">
            {[SECTION[item.section], item.by, item.day].join(' · ')}
          </span>
        </div>
        <span className="b2-tags">
          {item.source === 'prescribed' ? <Badge tone="info">وُصف هنا بعد آخر إجابات</Badge> : null}
          {item.risk !== undefined || item.severe || item.source === 'app' ? chipOf(item) : null}
        </span>
      </div>
      {denied ? (
        <Line icon="warning" tone="warn">
          {`الجواب في ${denied} كان «لا»، والملف يقول غير ذلك. يبقى حتى ينهيه طبيب بسبب.`}
        </Line>
      ) : null}
      {risk && !op.done ? (
        <div className="c-advice">
          <p>{risk.advice[op.kind]}</p>
          <p className="text-caption text-text-muted">{`المصدر: ${risk.source}`}</p>
        </div>
      ) : null}
      {onWarfarin(item) && op.kind === 'pull' ? (
        <InrBox inr={inr} done={op.done} onInr={onInr} />
      ) : null}
    </li>
  );
}
export const onWarfarin = (i: FileItem) => i.name.includes('وارفارين') && !i.past;
