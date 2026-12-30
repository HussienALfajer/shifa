// A paper of instructions: as it is printed, and frozen when it is given.
import { DOCTOR, numbered } from '../plans/model.ts';
import { type Handout, MEDICINES, operation, PARTS, PHONE, URGENT } from './texts.ts';

export function Sheet({
  h,
  line,
  own = false,
  state,
}: {
  h: Handout;
  /** The dentist's own line for this patient. */
  line: string;
  /** The clinic's text, not Shifa's. */
  own?: boolean;
  state: 'preview' | 'given' | 'back';
}) {
  return (
    <article className="v-paper b2-paper g-paper">
      <header>
        <div>
          <b>مجمع النجار الطبي</b>
          <span>{`حلب، شارع النيل · ${PHONE}`}</span>
        </div>
        <div>
          <span>{DOCTOR}</span>
          <span>05/01/2027</span>
        </div>
      </header>
      <h2>{h.title}</h2>
      {state === 'back' ? <p className="b2-stamp">سُحبت في 05/01/2027</p> : null}
      <p>
        {`الاسم: مريض تجريبي · ملف 1042 · الرقم ${state === 'preview' ? '—' : numbered('2027-000031')}`}
      </p>
      {line ? (
        <section>
          <h3>كلمة من طبيبتك</h3>
          <p>{line}</p>
        </section>
      ) : null}
      {PARTS.map(([id, title]) =>
        h.parts[id].length > 0 ? (
          <section key={id}>
            <h3>{title}</h3>
            <ul>
              {h.parts[id].map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </section>
        ) : null,
      )}
      {operation(h) ? (
        <p>
          <b>{MEDICINES}</b>
        </p>
      ) : null}
      <p className="b2-paper-sums">
        <b>{`هاتف العيادة: ${PHONE}`}</b>
        {operation(h) ? <span className="g-block">{URGENT}</span> : null}
      </p>
      <footer>{`${own ? 'نص العيادة' : 'نص شفاء'}، نسخة 1. صفحة 1 من 1`}</footer>
    </article>
  );
}
