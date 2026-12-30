// One safety question: what is asked, the three answers, what a yes asks next, and what the file or
// the patient's app says about the same thing.
import { Badge, Button, Callout, DatePicker, Input, ToggleChip } from '@shifa/ui';
import { type Answer, type FileItem, lineOf, NO, SAYS, type Say, UNKNOWN, yes } from './model.ts';
import type { Extra, Question } from './questions.ts';

const ORDER: readonly Say[] = ['no', 'yes', 'unknown'];
const digits = (v: string) => v.replace(/[^\d.]/g, '');

export function Answers3({
  name,
  say,
  off = false,
  onSay,
}: {
  name: string;
  say: Say | undefined;
  off?: boolean;
  /** Nothing: the same answer was pressed again, and the question counts as not asked. */
  onSay: (s: Say | undefined) => void;
}) {
  return (
    <div role="group" aria-label={name} className="c-says">
      {ORDER.map((s) => (
        <ToggleChip
          key={s}
          pressed={say === s}
          disabled={off}
          onClick={() => {
            onSay(say === s ? undefined : s);
          }}
        >
          {SAYS[s]}
        </ToggleChip>
      ))}
    </div>
  );
}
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
          value={value ? value.split('/').reverse().join('-') : null}
          onValueChange={(v) => {
            onValue((v ?? '').split('-').reverse().join('/'));
          }}
        />
      </div>
    );
  return (
    <div className={x.kind === 'number' ? 'c-short' : 'c-long'}>
      <Input
        label={x.label}
        {...(x.kind === 'number'
          ? { inputMode: 'decimal' as const, maxLength: 5 }
          : { maxLength: 200 })}
        value={value}
        onValueChange={(v) => {
          onValue(x.kind === 'number' ? digits(v) : v);
        }}
      />
    </div>
  );
}

export function Row({
  q,
  a,
  before,
  item,
  doctor,
  onAnswer,
  onEnd,
}: {
  q: Question;
  a: Answer | undefined;
  /** What was said the last time, when that is too old to count. */
  before?: Answer | undefined;
  /** What the file holds about the same thing. */
  item: FileItem | undefined;
  doctor: boolean;
  onAnswer: (a: Answer | undefined) => void;
  /** The item of the file is over, with a reason: the doctor's own act. */
  onEnd: () => void;
}) {
  const app = item?.source === 'app';
  const clash = a?.say === 'no' && item !== undefined;
  const set = (id: string, v: string) => {
    onAnswer(yes({ ...a?.detail, [id]: v }));
  };
  return (
    <li className="c-row" id={`q-${q.id}`} data-open={a === undefined}>
      <div className="c-ask">
        <div className="c-name">
          <b>{q.name}</b>
          {q.help ? <span className="text-caption text-text-muted">{q.help}</span> : null}
          <span className="b2-tags">
            {a === undefined ? <Badge tone="outline">لم يُسأل</Badge> : null}
            {before && a === undefined ? (
              <span className="text-caption text-text-muted">
                {`في المرة السابقة: ${SAYS[before.say]}`}
              </span>
            ) : null}
            {app ? <Badge tone="info">ذكره المريض في التطبيق</Badge> : null}
          </span>
          {app ? (
            <span className="text-caption text-text-muted">{`كتب: «${lineOf(item)}»، ${item.day}`}</span>
          ) : null}
        </div>
        <Answers3
          name={q.name}
          say={a?.say}
          onSay={(s) => {
            onAnswer(s === undefined ? undefined : s === 'yes' ? yes() : s === 'no' ? NO : UNKNOWN);
          }}
        />
      </div>
      {a?.say === 'yes' && q.more.length > 0 ? (
        <div className="c-more bg-bg-surface-raised">
          {q.more
            .filter((x) => !x.when || a.detail[x.when[0]] === x.when[1])
            .map((x) => (
              <One
                key={x.id}
                x={x}
                value={a.detail[x.id] ?? ''}
                onValue={(v) => {
                  set(x.id, v);
                }}
              />
            ))}
        </div>
      ) : null}
      {clash ? (
        <>
          <Callout tone="warning" title={`الملف يقول غير ذلك: ${lineOf(item)}`}>
            {`${item.by}، ${item.day}. يبقى في الملف وفي التنبيهات حتى ينهيه طبيب بسبب.`}
          </Callout>
          <div className="v-acts">
            <Button
              size="sm"
              onClick={() => {
                onAnswer(yes());
              }}
            >
              صحّح الإجابة إلى «نعم»
            </Button>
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
