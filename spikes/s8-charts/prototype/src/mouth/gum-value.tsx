// One place of the gum exam in the table: its number, and whether it bled.
import {
  type Exam,
  type Field,
  keyOf,
  REAL_CHANGE,
  type SiteKey,
  sameSite,
} from '../perio/model.ts';
import { place, SITE_WORD, sideWord } from '../perio/words.ts';
import { depthTone, type Entering } from './gum-line.ts';

/** One number of the table. */
export function Value({
  at,
  field,
  exam,
  before,
  entry,
  near,
}: {
  at: SiteKey;
  field: Field;
  exam: Exam;
  before: Exam;
  entry: Entering;
  /** On a neighbouring tooth: smaller, and without the last exam. */
  near: boolean;
}) {
  const v = exam[keyOf(at)];
  const here = entry.field === field && entry.at !== undefined && sameSite(entry.at, at);
  const waiting = here ? (entry.tens ? '1_' : entry.minus ? '−' : '') : '';
  const old = before[keyOf(at)]?.depth;
  const rise = old !== undefined && v?.depth !== undefined ? v.depth - old : 0;
  const value = v?.[field];
  const then = field === 'depth' && old !== undefined ? `، في الفحص السابق ${String(old)} مم` : '';
  const said = `${value === undefined ? 'بلا قياس' : `${String(value)} مم`}${then}`;
  const name = field === 'depth' ? '' : 'حافة اللثة، ';
  return (
    <button
      type="button"
      className={field}
      data-field={field}
      data-near={near}
      aria-current={here ? 'true' : undefined}
      data-deep={field === 'depth' ? depthTone(v?.depth) : undefined}
      aria-label={`${name}${near ? place(at) : `${sideWord(at.side, at.n)}، ${SITE_WORD[at.site]}`}: ${said}`}
      onClick={() => {
        entry.pick(at, field);
      }}
    >
      <span dir="ltr">{waiting === '' ? (value ?? '·') : waiting}</span>
      {field === 'depth' && !near && old !== undefined ? (
        <small dir="ltr" data-worse={rise >= REAL_CHANGE}>
          {rise >= REAL_CHANGE ? `▲${String(old)}` : old}
        </small>
      ) : null}
    </button>
  );
}

/** Bleeding is marked on its own place, whenever it is seen. */
export function Drop({ at, exam, entry }: { at: SiteKey; exam: Exam; entry: Entering }) {
  const v = exam[keyOf(at)];
  const dry = v?.bleeding === false;
  const open = v?.depth !== undefined && v.bleeding === undefined;
  return (
    <button
      type="button"
      className="drop"
      disabled={v?.depth === undefined}
      data-dry={dry}
      data-open={open}
      aria-pressed={v?.bleeding === true}
      aria-label={`نزف: ${place(at)}${dry ? '، لم ينزف' : open ? '، لم يُحدَّد' : ''}`}
      onClick={() => {
        entry.bleed(at);
      }}
    >
      <i />
    </button>
  );
}
