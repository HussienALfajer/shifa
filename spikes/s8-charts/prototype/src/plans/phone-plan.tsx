// The plan as the patient reads it: plain words first, the number to match the paper after them.
import { Icon } from '@shifa/ui';
import { counted, type Item, money, net, PHASES, totals } from './model.ts';

export function PhoneSums({ items }: { items: readonly Item[] }) {
  return (
    <div className="pb-sums">
      {totals(counted(items)).map((s) => (
        <p key={s.cur}>
          <span>المجموع</span>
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
}: {
  item: Item;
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
        {item.state === 'accepted' ? <em data-good>قبلته</em> : null}
      </div>
      <strong>
        <bdi>{money(net(item), item.cur)}</bdi>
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
}: {
  items: readonly Item[];
  answers?: Readonly<Record<string, Answer>>;
  onAnswer?: (i: Item, a: Answer) => void;
}) {
  return (
    <>
      {PHASES.map((name, p) => {
        const of = items.filter(
          (i) => i.phase === p && !['cancelled', 'impossible'].includes(i.state),
        );
        if (of.length === 0) return null;
        const plain = of.filter((i) => !i.choice);
        const choice = of.filter((i) => i.choice);
        const draw = (i: Item) => (
          <PhoneItem
            key={i.id}
            item={i}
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
                <p>لهذا المكان أكثر من حل. اختر واحدًا، أو اسأل طبيبك.</p>
                <ul>{choice.map(draw)}</ul>
              </div>
            ) : null}
          </section>
        );
      })}
      <PhoneSums items={items} />
    </>
  );
}
