// A paper of instructions: as it is printed, and frozen when it is given.
import { DOCTOR, numbered } from '../plans/model.ts';
import { type Handout, PARTS, PHONE, standing } from './texts.ts';

export const WHO = { name: 'مريض تجريبي', file: '1042' };
export const CHILD = { name: 'طفل تجريبي', file: '1061' };

export function Sheet({
  h,
  line,
  own = false,
  version = 1,
  who = WHO,
  number,
  state,
}: {
  h: Handout;
  /** The dentist's own line for this patient. */
  line: string;
  /** The clinic's text, not Shifa's. */
  own?: boolean;
  version?: number;
  /** Whose paper it is: the patient of this visit, never typed. */
  who?: { name: string; file: string };
  /** Once it is given. */
  number?: string | undefined;
  /** `sample`: read in a list, for nobody. */
  state: 'preview' | 'given' | 'back' | 'sample';
}) {
  const fixed = standing(h, own);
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
      {state === 'back' ? <p className="b2-stamp">أُلغيت في 05/01/2027</p> : null}
      {state === 'sample' ? null : (
        <p>{`الاسم: ${who.name} · ملف ${who.file} · الرقم ${number ? numbered(number) : '—'}`}</p>
      )}
      {line ? (
        <section>
          <h3>ملاحظة من الطبيب</h3>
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
      {fixed ? (
        <p>
          <b>{fixed.medicines}</b>
        </p>
      ) : null}
      <div className="b2-paper-sums">
        <b>{`هاتف العيادة: ${PHONE}`}</b>
        {fixed ? (
          <ul>
            {fixed.urgent.map((u) => (
              <li key={u}>{u}</li>
            ))}
          </ul>
        ) : null}
      </div>
      <footer>{`${own ? 'نص العيادة' : 'نص شفاء'}، نسخة ${String(version)}. صفحة 1 من 1`}</footer>
    </article>
  );
}
