// «تعليمات للمريض» in the patient's app: a paper in «ملفي», read at night with one press to the
// clinic. The app itself is Flutter; this is how it looks and behaves.
import { Icon } from '@shifa/ui';
import { useState } from 'react';
import { DOCTOR } from '../plans/model.ts';
import { Band, CLINIC, Go, Message, Phone } from '../plans/phone-parts.tsx';
import { handout, PARTS, PHONE, standing } from './texts.ts';

export type PhoneCase =
  | 'list'
  | 'open'
  | 'child'
  | 'back'
  | 'cancelled'
  | 'offline'
  | 'lost'
  | 'error'
  | 'wait';
const LINE = 'القطب ثلاث، وموعد إزالتها الثلاثاء 12/01/2027.';

export function HandoutPhone({ id, big }: { id: PhoneCase; big: boolean }) {
  const [list, setList] = useState(id === 'list');
  const [called, setCalled] = useState(false);
  const [tried, setTried] = useState(false);
  const child = id === 'child';
  const h = handout(child ? 'pull-child' : 'cut');
  const fixed = standing(h, false);
  const back = () => {
    setList(true);
  };
  if (list)
    return (
      <Phone title="ملفي الطبي" big={big}>
        <div className="pa-chips">
          {['الكل', 'أنا', 'طفلي'].map((p) => (
            <span key={p} data-on={p === (child ? 'طفلي' : 'الكل')}>
              {p}
            </span>
          ))}
        </div>
        <h2 className="g-head">الثلاثاء 05/01/2027</h2>
        <div className="pa-rows">
          {id === 'back' ? null : (
            <button
              type="button"
              onClick={() => {
                setList(false);
              }}
            >
              <Icon name="file-text" />
              <span>
                <b>تعليمات للمريض</b>
                <small>{h.title}</small>
                <small>{`${DOCTOR} · ${CLINIC}`}</small>
              </span>
              {id === 'cancelled' ? <em>ملغاة</em> : <em data-new>جديدة</em>}
            </button>
          )}
          <button type="button">
            <Icon name="medicines" />
            <span>
              <b>وصفة طبية</b>
              <small>{DOCTOR}</small>
              <small>{CLINIC}</small>
            </span>
          </button>
        </div>
        <p className="pa-quiet">أوراق كل العيادات في قائمة واحدة، الأحدث أولًا.</p>
      </Phone>
    );
  const readable = !['back', 'error', 'wait', 'lost'].includes(id) || (id === 'error' && tried);
  const call = (
    <Go
      onClick={() => {
        setCalled(true);
      }}
    >
      <Icon name="phone" />
      {`اتصل بالعيادة ${PHONE}`}
    </Go>
  );
  return (
    <Phone title="تعليمات للمريض" big={big} onBack={back} foot={readable ? call : undefined}>
      {id === 'wait' ? (
        <div className="pa-wait" role="status">
          <span className="sr-only">تُفتح التعليمات</span>
          <i />
          <i />
          <i />
        </div>
      ) : id === 'back' ? (
        <Message icon="eye" title="لم تعد هذه التعليمات متاحة" go={call}>
          سحبتها العيادة. للسؤال عن السبب أو عن تعليمات جديدة يُرجى الاتصال بها.
        </Message>
      ) : id === 'lost' ? (
        <Message icon="wifi-slash" title="لا اتصال، ولم تُفتح هذه الورقة من قبل" go={call}>
          تُحفظ على الهاتف بعد فتحها أول مرة، فتُقرأ بعدها دون اتصال.
        </Message>
      ) : id === 'error' && !tried ? (
        <Message
          icon="warning"
          title="تعذّر فتح التعليمات"
          go={
            <>
              <Go
                onClick={() => {
                  setTried(true);
                }}
              >
                أعد المحاولة
              </Go>
              {call}
            </>
          }
        >
          الملف محفوظ. إن كان الأمر مستعجلًا فالاتصال بالعيادة أسرع.
        </Message>
      ) : (
        <article className="g-read">
          {id === 'offline' ? (
            <Band tone="warning">
              <p>لا اتصال. هذه النسخة محفوظة على هذا الهاتف منذ اليوم 12:05.</p>
            </Band>
          ) : null}
          {id === 'cancelled' ? (
            <Band tone="warning">
              <p>
                ألغت العيادة هذه الورقة في 05/01/2027. للتعليمات الصحيحة يُرجى الاتصال بها. ما تحت
                «لا ينتظر العيادة» يبقى صحيحًا.
              </p>
            </Band>
          ) : null}
          <h2 className="g-head">{h.title}</h2>
          <p className="pa-quiet">{`${child ? 'طفل تجريبي · ' : ''}${DOCTOR} · 05/01/2027`}</p>
          {child ? null : (
            <section data-line>
              <h3>ملاحظة من الطبيب</h3>
              <p>{LINE}</p>
            </section>
          )}
          {fixed ? (
            <section data-urgent>
              <h3>لا ينتظر العيادة</h3>
              <ul>
                {fixed.urgent.map((u) => (
                  <li key={u}>{u}</li>
                ))}
              </ul>
            </section>
          ) : null}
          {/* What to call for stands first: this page is opened when something worries. */}
          {[...PARTS].reverse().map(([part, title]) => (
            <section key={part} data-call={part === 'call' || undefined}>
              <h3>{title}</h3>
              <ul>
                {h.parts[part].map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </section>
          ))}
          {fixed ? <p>{fixed.medicines}</p> : null}
        </article>
      )}
      {called ? (
        <Band>
          <p>هنا يفتح الهاتف شاشة الاتصال برقم العيادة.</p>
        </Band>
      ) : null}
    </Phone>
  );
}
