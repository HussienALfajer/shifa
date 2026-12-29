// A consent as it is printed and kept: the text that was read, the teeth, and who signed.
import { PULL_TEXT, TEETH_WORDS } from './consent-text.ts';
import { DOCTOR, numbered } from './model.ts';

export const NUMBER = numbered('2027-000057');
export function ConsentPaper({ state }: { state: 'signed' | 'withdrawn' | 'cancelled' | 'empty' }) {
  return (
    <article className="v-paper b2-paper">
      <header>
        <div>
          <b>مجمع النجار الطبي</b>
          <span>حلب، شارع النيل · 021 000 0000</span>
        </div>
        <div>
          <span>{DOCTOR}</span>
          <span>طبيبة أسنان</span>
        </div>
      </header>
      <h2>{PULL_TEXT.title}</h2>
      {state === 'withdrawn' ? (
        <p className="b2-stamp">سُحبت الموافقة في 10/01/2027</p>
      ) : state === 'cancelled' ? (
        <p className="b2-stamp">ملغاة: وقّعها مريض آخر</p>
      ) : null}
      <p>
        {`المريض: مريض تجريبي · ملف 1042 · 42 سنة · رقم الموافقة ${state === 'empty' ? '—' : NUMBER}`}
      </p>
      <p>
        <b>{`قلع بسيط. ${TEETH_WORDS}`}</b>
      </p>
      {PULL_TEXT.parts.map(([title, lines]) => (
        <section key={title}>
          <h3>{title}</h3>
          <p>{lines.join(' ')}</p>
        </section>
      ))}
      <p>
        <b>{PULL_TEXT.say}</b>
      </p>
      <div className="b2-paper-sign">
        <p>
          الاسم والصلة:
          <i>{state === 'empty' ? '' : 'مريض تجريبي'}</i>
        </p>
        <p>
          التوقيع:
          <i>
            {state === 'empty' ? null : (
              <svg viewBox="0 0 200 40" aria-hidden="true">
                <path
                  d="M10 28C30 2 40 38 58 18S86 6 96 26 130 34 146 12 170 26 190 16"
                  fill="none"
                  stroke="#17332b"
                  strokeWidth="2"
                />
              </svg>
            )}
          </i>
        </p>
        <p>
          التاريخ:
          <i>{state === 'empty' ? '' : '02/01/2027'}</i>
        </p>
      </div>
      <footer>
        {state === 'empty'
          ? 'نص الموافقة: نسخة 3. صفحة 1 من 1'
          : 'وُقّعت على الشاشة 02/01/2027 الساعة 10:12 بحضور د. سمر العلي. نص الموافقة: نسخة 3. صفحة 1 من 1'}
      </footer>
    </article>
  );
}
