// The plan as the patient reads it: plain words first, the number to match the paper after them.
import { Icon } from '@shifa/ui';
import { counted, full, type Item, money, net, PHASES, totals } from './model.ts';

export function PhoneSums({
  items,
  label = 'المجموع',
}: {
  items: readonly Item[];
  label?: string;
}) {
  return (
    <div className="pb-sums">
      {totals(counted(items)).map((s) => (
        <p key={s.cur}>
          <span>{label}</span>
          <b>
            <bdi>{money(s.sum, s.cur)}</bdi>
          </b>
        </p>
      ))}
    </div>
  );
}
export type Answer = 'yes' | 'no' | undefined;
export function PhoneItem({
  item,
  answer,
  onAnswer,
  mark,
}: {
  item: Item;
  /** What the newer offer changed in it. */
  mark?: string | undefined;
  answer?: Answer;
  onAnswer?: ((a: Answer) => void) | undefined;
}) {
  const done = item.state === 'done';
  return (
    <li className="pb-item" data-done={done}>
      <div>
        <b>{item.plain}</b>
        <small>
          {[item.at.length > 3 && !item.place ? item.at : `السن ${item.at}`, item.name].join(' · ')}
        </small>
        {item.recommended ? <em>يقترحه طبيبك</em> : null}
        {done ? (
          <em data-good>
            <Icon name="check" /> {`أُنجز ${item.doneOn ?? ''}`}
          </em>
        ) : null}
        {item.state === 'declined' ? <em>لم تقبله</em> : null}
        {item.state === 'expired' ? <em>انتهى عرضه</em> : null}
        {item.state === 'cancelled' ? <em>أُلغي</em> : null}
        {item.booked ? <em>{`موعدك ${item.booked}`}</em> : null}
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
          <button
            type="button"
            aria-pressed={answer === 'no'}
            onClick={() => {
              onAnswer('no');
            }}
          >
            لا أريده
          </button>
        </div>
      ) : null}
    </li>
  );
}
export function PhonePlan({
  items,
  answers,
  onAnswer,
  marks,
  label,
  all = false,
}: {
  items: readonly Item[];
  marks?: Readonly<Record<string, string>>;
  label?: string;
  /** With what was cancelled too: a stopped plan. */
  all?: boolean;
  answers?: Readonly<Record<string, Answer>>;
  onAnswer?: (i: Item, a: Answer) => void;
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
        const draw = (i: Item) => (
          <PhoneItem
            key={i.id}
            item={i}
            mark={marks?.[i.id]}
            answer={answers?.[i.id]}
            onAnswer={
              onAnswer
                ? (a) => {
                    onAnswer(i, a);
                  }
                : undefined
            }
          />
        );
        return (
          <section key={name} className="pb-phase">
            <h3>{name}</h3>
            {plain.length > 0 ? <ul>{plain.map(draw)}</ul> : null}
            {choice.length > 0 ? (
              <div className="pb-choice">
                {choice.some((i) => i.state === 'offered') ? (
                  <p>{`لهذا المكان أكثر من حل.${onAnswer ? ' اختر واحدًا، أو اسأل طبيبك.' : ''}`}</p>
                ) : null}
                <ul>{choice.map(draw)}</ul>
              </div>
            ) : null}
          </section>
        );
      })}
      <PhoneSums items={items} {...(label ? { label } : {})} />
    </>
  );
}
