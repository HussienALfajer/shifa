// The last page: what is accepted with its total, what is not, what stays open, and what pressing
// the button does not do.
import { Icon } from '@shifa/ui';
import { type Item, money, net } from './model.ts';
import type { Answers } from './phone-app.tsx';
import { Band, Go, Phone } from './phone-parts.tsx';
import { PhoneSums } from './phone-plan.tsx';

const tooth = (i: Item) => (i.at.length > 3 && !i.place ? i.at : `السن ${i.at}`);
function Group({ title, items, price }: { title: string; items: readonly Item[]; price: boolean }) {
  if (items.length === 0) return null;
  return (
    <section className="pb-last">
      <h3>{title}</h3>
      <ul>
        {items.map((i) => (
          <li key={i.id}>
            <span>
              {i.plain} <small>{tooth(i)}</small>
            </span>
            {price ? (
              <b>
                <bdi>{money(net(i), i.cur)}</bdi>
              </b>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
export function Last({
  items,
  answers,
  before,
  until,
  child,
  big,
  online,
  onOnline,
  onBack,
  onSave,
}: {
  items: readonly Item[];
  answers: Answers;
  /** Before a changed answer. */
  before: readonly Item[] | null;
  until: string;
  child: boolean;
  big: boolean;
  online: boolean;
  onOnline: () => void;
  onBack: () => void;
  onSave: () => void;
}) {
  const asks = items.filter((i) => i.state === 'offered');
  const yes = asks.filter((i) => answers[i.id] === 'yes');
  /** The other choice for a place already answered is no answer of its own. */
  const no = asks.filter(
    (i) => answers[i.id] === 'no' && !(i.choice && yes.some((o) => o.choice === i.choice)),
  );
  const later = asks.filter((i) => !answers[i.id]);
  const booked = no.filter((i) => before?.find((b) => b.id === i.id)?.booked);
  return (
    <Phone
      title="راجع ردك"
      big={big}
      onBack={onBack}
      foot={
        <>
          {online ? null : (
            <Band tone="warning">
              <p>لا اتصال. لم يُرسل ردك، وهو محفوظ في هذه الصفحة.</p>
            </Band>
          )}
          <Go onClick={online ? onSave : onOnline}>{online ? 'أؤكد ردي' : 'حاول من جديد'}</Go>
          <Go soft onClick={onBack}>
            ارجع وعدّل
          </Go>
        </>
      }
    >
      {child ? <p>ترد عن طفلك.</p> : null}
      <Group title={child ? 'تقبل له' : 'تقبل'} items={yes} price />
      {yes.length > 0 ? <PhoneSums items={yes} label="مجموع ما تقبله" /> : null}
      <Group title="لا تريد" items={no} price={false} />
      <Group title="لم تقرر بعد" items={later} price={false} />
      {later.length > 0 ? <p className="pa-quiet">{`يبقى معروضًا عليك حتى ${until}.`}</p> : null}
      {booked.map((i) => (
        <Band key={i.id} tone="warning">
          {`موعدك ${i.booked ?? ''} يبقى محجوزًا. اتصل بالعيادة إن أردت إلغاءه.`}
        </Band>
      ))}
      <ul className="pb-not" aria-label="ما لا يفعله ردك">
        <li>
          <Icon name="wallet-money" /> لا يُدفع شيء الآن.
        </li>
        <li>
          <Icon name="calendar" /> لا يُحجز موعد.
        </li>
        <li>
          <Icon name="file-text" /> ليس هذا موافقة على إجراء العلاج. تسألك العيادة عنها قبل البدء.
        </li>
      </ul>
    </Phone>
  );
}
