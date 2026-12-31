// An examination written without the network, whose visit was signed elsewhere before it arrived.
import { Button } from '@shifa/ui';
import { useState } from 'react';
import { Ask } from '../plans/ask.tsx';
import { noteLines, REFUSED, REFUSED_DAY } from './exam-model.ts';

export function Kept({ onTake, onDrop }: { onTake: () => void; onDrop: () => void }) {
  const [sure, setSure] = useState(false);
  return (
    <section
      className="c-group border-status-warning-border bg-status-warning-bg"
      aria-label="لم يُرسل"
    >
      <b>{`فحص ${REFUSED_DAY} لم يُقبل: وُقّعت تلك الزيارة على جهاز آخر قبل أن يصل`}</b>
      <ul className="b2-rows">
        {noteLines(REFUSED).map((l) => (
          <li key={l} className="b2-row">
            {l}
          </li>
        ))}
      </ul>
      <p>
        بقي محفوظًا على هذا الجهاز وحده. خذه إلى زيارة اليوم فيُكتب فيها بيومه الحقيقي و«سُجّل دون
        اتصال»، أو احذفه. يُحذف وحده في 01/02/2027، بعد 27 يومًا.
      </p>
      <div className="v-acts">
        <Button variant="primary" onClick={onTake}>
          خذه إلى زيارة اليوم
        </Button>
        <Button
          onClick={() => {
            setSure(true);
          }}
        >
          احذفه
        </Button>
      </div>
      {sure ? (
        <Ask
          title="حذف الفحص المحفوظ؟"
          text="لا نسخة أخرى منه، ولا يعود بعد حذفه."
          ok="احذفه نهائيًا"
          danger
          onOk={onDrop}
          onClose={() => {
            setSure(false);
          }}
        />
      ) : null}
    </section>
  );
}
