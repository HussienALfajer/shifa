// The plan as the patient reads it: plain words first, the number to match the paper after them.
import { Icon } from '@shifa/ui';
import type { ReactNode } from 'react';
import { counted, full, type Item, money, net, PHASES, totals } from './model.ts';

export type Answer = 'yes' | 'no' | undefined;
export type Answers = Readonly<Record<string, Answer>>;

export function PhoneSums({
  items,
  label = 'المجموع',
  note,
}: {
  items: readonly Item[];
  label?: string;
  note?: string;
}) {
  return (
    <div className="pb-sums">
      <span>{label}</span>
      <div>
        {totals(items).map((s) => (
          <b key={s.cur}>
            <bdi>{money(s.sum, s.cur)}</bdi>
          </b>
        ))}
      </div>
      {note ? <small>{note}</small> : null}
    </div>
  );
}
/** What was accepted and what still waits are two sums: the second is not owed. */
export function PhoneTotals({ items, answers }: { items: readonly Item[]; answers: Answers }) {
  const now = items.map((i): Item => {
    const a = i.state === 'offered' ? answers[i.id] : undefined;
    return a ? { ...i, state: a === 'yes' ? 'accepted' : 'declined' } : i;
  });
  const yes = now.filter((i) => i.state === 'accepted' || i.state === 'done');
  const waits = counted(now).filter((i) => i.state === 'offered' || i.state === 'expired');
  const guess = waits.some((i) => i.choice);
  const note = guess ? { note: 'محسوب فيه الحل الذي يقترحه الطبيب.' } : {};
  if (yes.length === 0)
    return waits.length > 0 ? <PhoneSums items={waits} label="مجموع الخطة" {...note} /> : null;
  if (now.some((i) => i.state === 'cancelled'))
    return <PhoneSums items={yes} label="مجموع ما أُنجز" />;
  return (
    <>
      <PhoneSums
        items={yes}
        label={items.some((i) => answers[i.id] === 'yes') ? 'ما تقبله' : 'ما قبلته'}
      />
      {waits.length > 0 ? <PhoneSums items={waits} label="ما لم تقرره بعد" {...note} /> : null}
    </>
  );
}

export function PhoneItem({
  item,
  answer,
  onAnswer,
  onChange,
  mark,
}: {
  item: Item;
  /** What the newer offer changed in it. */
  mark?: string | undefined;
  answer?: Answer;
  onAnswer?: ((a: Answer) => void) | undefined;
  /** An answer already sent may be opened again. */
  onChange?: (() => void) | undefined;
}) {
  return (
    <li className="pb-item" data-done={item.state === 'done'}>
      <div>
        <b>{item.plain}</b>
        <small>
          {[item.at.length > 3 && !item.place ? item.at : `السن ${item.at}`, item.name].join(' · ')}
        </small>
        {item.recommended ? <em>يقترحه الطبيب</em> : null}
        {item.state === 'done' ? (
          <em data-good>
            <Icon name="check" /> {`أُنجز ${item.doneOn ?? ''}`}
          </em>
        ) : null}
        {item.state === 'declined' ? <em>لم تقبله</em> : null}
        {item.state === 'expired' ? <em>انتهى عرضه</em> : null}
        {item.state === 'cancelled' ? <em>أُلغي</em> : null}
        {mark ? <em data-mark>{mark}</em> : null}
        {item.state === 'accepted' ? <em data-good>قبلته</em> : null}
      </div>
      <strong>
        <bdi>{money(net(item), item.cur)}</bdi>
        {net(item) < full(item) ? (
          <small>
            قبل الحسم <bdi>{money(full(item), item.cur)}</bdi>
          </small>
        ) : null}
      </strong>
      {onChange ? (
        <button
          type="button"
          className="pb-change"
          aria-label={`غيّر ردك على ${item.plain}`}
          onClick={onChange}
        >
          غيّر ردي
        </button>
      ) : null}
      {onAnswer && item.state === 'offered' ? (
        <div className="pb-ask" role="group" aria-label={`ردك على ${item.plain}`}>
          <button
            type="button"
            aria-pressed={answer === 'yes'}
            onClick={() => {
              onAnswer('yes');
            }}
          >
            {item.choice ? 'أختار هذا' : 'أقبل'}
          </button>
          {item.choice ? null : (
            <button
              type="button"
              data-no
              aria-pressed={answer === 'no'}
              onClick={() => {
                onAnswer('no');
              }}
            >
              لا أريده
            </button>
          )}
        </div>
      ) : null}
    </li>
  );
}
/** One place with several solutions is one question: this one, that one, or none of them. */
function Choice({
  items,
  answers,
  onNone,
  children,
}: {
  items: readonly Item[];
  answers: Answers;
  onNone?: (() => void) | undefined;
  children: ReactNode;
}) {
  const none = items.every((i) => answers[i.id] === 'no');
  const asks = items.some((i) => i.state === 'offered');
  return (
    <div className="pb-choice">
      {asks ? (
        <p>{`لهذا المكان أكثر من حل.${onNone ? ' اختر واحدًا، أو اسأل طبيبك.' : ''}`}</p>
      ) : null}
      <ul>{children}</ul>
      {onNone && asks ? (
        <div className="pb-ask" data-one>
          <button type="button" data-no aria-pressed={none} onClick={onNone}>
            {items.length > 2 ? 'لا أريد أيًّا منها' : 'لا أريد أيًّا منهما'}
          </button>
        </div>
      ) : null}
    </div>
  );
}
export function PhonePlan({
  items,
  answers = {},
  onAnswer,
  onNone,
  onChange,
  marks,
  sums,
  all = false,
}: {
  items: readonly Item[];
  marks?: Readonly<Record<string, string>>;
  sums?: ReactNode;
  /** With what was cancelled too: a stopped plan. */
  all?: boolean;
  answers?: Answers;
  onAnswer?: ((i: Item, a: Answer) => void) | undefined;
  onNone?: ((of: readonly Item[]) => void) | undefined;
  onChange?: ((i: Item) => void) | undefined;
}) {
  return (
    <>
      {PHASES.map((name, p) => {
        const of = items.filter(
          (i) => i.phase === p && (all || !['cancelled', 'impossible'].includes(i.state)),
        );
        if (of.length === 0) return null;
        const plain = of.filter((i) => !i.choice);
        const choice = of.filter((i) => i.choice);
        const draw = (i: Item) => {
          const open = ['accepted', 'declined'].includes(i.state) && !i.charged;
          /** Of a place already answered the chosen one opens the question again. */
          const first =
            !i.choice ||
            i.state === 'accepted' ||
            !choice.some((o) => o.state === 'accepted' || o.state === 'done');
          return (
            <PhoneItem
              key={i.id}
              item={i}
              mark={marks?.[i.id]}
              answer={answers[i.id]}
              onChange={
                onChange && open && first
                  ? () => {
                      onChange(i);
                    }
                  : undefined
              }
              onAnswer={
                onAnswer
                  ? (a) => {
                      onAnswer(i, a);
                    }
                  : undefined
              }
            />
          );
        };
        return (
          <section key={name} className="pb-phase">
            <h3>{name}</h3>
            {plain.length > 0 ? <ul>{plain.map(draw)}</ul> : null}
            {choice.length > 0 ? (
              <Choice
                items={choice}
                answers={answers}
                onNone={
                  onNone
                    ? () => {
                        onNone(choice);
                      }
                    : undefined
                }
              >
                {choice.map(draw)}
              </Choice>
            ) : null}
          </section>
        );
      })}
      {sums ?? <PhoneTotals items={items} answers={answers} />}
    </>
  );
}
