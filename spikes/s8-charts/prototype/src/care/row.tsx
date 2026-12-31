// One safety question: what is asked, the three answers, what a yes asks next, and what the file or
// the patient's app says about the same thing.
import { Badge, Button, Callout, DatePicker, Input, ToggleChip } from '@shifa/ui';
import { InrEntry } from './inr.tsx';
import {
  type Answer,
  type FileItem,
  type Inr,
  lineOf,
  SAYS,
  type Say,
  says,
  TODAY,
  yes,
} from './model.ts';
import type { Extra, Question } from './questions.ts';

const ORDER: readonly Say[] = ['no', 'yes', 'unknown'];
const digits = (v: string) => v.replace(/[^\d.]/g, '');

export function Answers3({
  name,
  say,
  onSay,
}: {
  name: string;
  say: Say | undefined;
  onSay: (s: Say) => void;
}) {
  return (
    <div role="group" aria-label={name} className="c-says">
      {ORDER.map((s) => (
        <ToggleChip
          key={s}
          pressed={say === s}
          onClick={() => {
            onSay(s);
          }}
        >
          {SAYS[s]}
        </ToggleChip>
      ))}
    </div>
  );
}
export const slashed = (iso: string | null) => (iso ?? '').split('-').reverse().join('/');
export const dashed = (day: string | undefined) =>
  day ? day.split('/').reverse().join('-') : null;

function One({ x, value, onValue }: { x: Extra; value: string; onValue: (v: string) => void }) {
  if (x.kind === 'chips' || x.kind === 'many') {
    const on = value ? value.split('، ') : [];
    return (
      <div role="group" aria-label={x.label} className="c-field">
        <span className="text-caption text-text-muted">{x.label}</span>
        <div className="c-says">
          {(x.options ?? []).map((o) => (
            <ToggleChip
              key={o}
              pressed={on.includes(o)}
              onClick={() => {
                const next = on.includes(o)
                  ? on.filter((v) => v !== o)
                  : x.kind === 'many'
                    ? [...on, o]
                    : [o];
                onValue(next.join('، '));
              }}
            >
              {o}
            </ToggleChip>
          ))}
        </div>
      </div>
    );
  }
  if (x.kind === 'date')
    return (
      <div className="c-short">
        <DatePicker
          label={x.label}
          value={dashed(value)}
          onValueChange={(v) => {
            onValue(slashed(v));
          }}
        />
      </div>
    );
  return (
    <div className={x.kind === 'number' ? 'c-short' : 'c-long'}>
      <Input
        label={x.label}
        {...(x.kind === 'number'
          ? { inputMode: 'numeric' as const, maxLength: 4 }
          : { maxLength: 200 })}
        value={value}
        onValueChange={(v) => {
          onValue(x.kind === 'number' ? digits(v) : v);
        }}
      />
    </div>
  );
}

export interface RowProps {
  q: Question;
  a: Answer | undefined;
  /** Asked anew in every visit: an answer of another day does not count. */
  anew: boolean;
  /** What was said the last time, when that is too old to count. */
  before?: Answer | undefined;
  /** What stood in the file about the same thing. */
  item: FileItem | undefined;
  /** This visit's answer wrote another beside it. */
  another: boolean;
  doctor: boolean;
  inr: Inr | undefined;
  onInr: (i: Inr) => void;
  /** `typing`: more of the same word, which «تراجع» takes back in one step. */
  onAnswer: (a: Answer, typing?: string) => void;
  /** The item of the file is over, with a reason: the doctor's own act. */
  onEnd: () => void;
}
export function Row({
  q,
  a: kept,
  anew,
  before,
  item,
  another,
  doctor,
  inr,
  onInr,
  onAnswer,
  onEnd,
}: RowProps) {
  const a = anew && kept?.day !== TODAY ? undefined : kept;
  const past = anew && kept?.day !== TODAY ? kept : before;
  const carried = a !== undefined && a.day !== TODAY;
  const app = item?.source === 'app';
  const denied = a?.say === 'no' && item !== undefined;
  const clash = item !== undefined && (denied || another);
  const has = (when: readonly [string, string]) =>
    (a?.detail[when[0]] ?? '').split('، ').includes(when[1]);
  return (
    <li className="c-row" id={`q-${q.id}`} data-open={a === undefined}>
      <div className="c-ask">
        <div className="c-name">
          <b>{q.name}</b>
          {q.help ? <span className="text-caption text-text-muted">{q.help}</span> : null}
          {past && a === undefined ? (
            <span className="text-caption text-text-muted">
              {`في المرة السابقة: ${SAYS[past.say]}`}
            </span>
          ) : null}
          {app ? (
            <span className="text-caption text-text-muted">
              {`في التطبيق، يوم ${item.day}: «${lineOf(item)}»`}
            </span>
          ) : null}
          {item?.source === 'prescribed' ? (
            <span className="text-caption text-text-muted">
              {`وُصف هنا في ${item.day}: ${item.name}`}
            </span>
          ) : null}
        </div>
        <div className="c-says">
          {a === undefined ? <Badge tone="outline">لم يُسأل</Badge> : null}
          {carried ? <Badge>{`من ${a.day}`}</Badge> : null}
          <Answers3
            name={q.full}
            say={a?.say}
            onSay={(s) => {
              // The lit answer pressed again loses nothing: one of another day is confirmed by it.
              if (s !== a?.say) onAnswer(says(s));
              else if (carried) onAnswer({ ...a, day: TODAY });
            }}
          />
        </div>
      </div>
      {a?.say === 'yes' && q.more.length > 0 ? (
        <div className="c-more bg-bg-surface-raised">
          {q.more
            .filter((x) => !x.when || has(x.when))
            .map((x) =>
              x.kind === 'inr' ? (
                <InrEntry key={x.id} inr={inr} onInr={onInr} />
              ) : (
                <One
                  key={x.id}
                  x={x}
                  value={a.detail[x.id] ?? ''}
                  onValue={(v) => {
                    onAnswer(
                      yes({ ...a.detail, [x.id]: v }),
                      ['text', 'number'].includes(x.kind) ? `${q.id}-${x.id}` : undefined,
                    );
                  }}
                />
              ),
            )}
        </div>
      ) : null}
      {clash ? (
        <>
          <Callout
            tone="warning"
            title={`${denied ? 'الملف يقول غير ذلك' : 'في الملف أيضًا'}: ${lineOf(item)}`}
          >
            {`سجّله: ${item.by}، ${item.day}. يبقى في الملف وفي التنبيهات حتى ينهيه طبيب بسبب.`}
          </Callout>
          <div className="v-acts">
            {denied ? (
              <Button
                size="sm"
                onClick={() => {
                  onAnswer(yes());
                }}
              >
                صحّح الإجابة إلى «نعم»
              </Button>
            ) : null}
            {doctor ? (
              <Button size="sm" variant="ghost" onClick={onEnd}>
                لم يعد قائمًا، أنهِه في الملف
              </Button>
            ) : null}
          </div>
        </>
      ) : null}
    </li>
  );
}
