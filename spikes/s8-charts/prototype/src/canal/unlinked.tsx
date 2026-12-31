import { Button } from '@shifa/ui';
import { useState } from 'react';
import { Ask } from '../plans/ask.tsx';

/** Sessions whose treatment was refused, kept on this device until the dentist says where they go. */
export function Unlinked({ onTake, onDrop }: { onTake: () => void; onDrop: () => void }) {
  const [sure, setSure] = useState(false);
  return (
    <section
      className="c-group border-status-warning-border bg-status-warning-bg"
      aria-label="لم تُربط بعد"
    >
      <b>جلسة السن 46، في 03/01/2027، لم تُربط بعد</b>
      <p>
        كتبتها دون شبكة، وفي أثنائها غيّر د. باسل الخطيب خطة هذا السن. الجلسة محفوظة على هذا الجهاز،
        ولا تؤخّر إرسال ما بعدها.
      </p>
      <ul className="b2-rows">
        {[
          'القناة الإنسية الدهليزية، حُضّرت، الطول العامل ⁦19.5⁩ مم',
          'القناة الوحشية، حُضّرت، الطول العامل ⁦20.5⁩ مم',
          'الإغلاق المؤقت: حشوة مؤقتة',
        ].map((l) => (
          <li key={l} className="b2-row">
            {l}
          </li>
        ))}
      </ul>
      <div className="v-acts">
        <Button variant="primary" onClick={onTake}>
          اربطها بعلاج السن 46 المفتوح
        </Button>
        <Button
          onClick={() => {
            setSure(true);
          }}
        >
          احذفها
        </Button>
      </div>
      {sure ? (
        <Ask
          title="حذف الجلسة المحفوظة؟"
          text="لا نسخة أخرى منها، ولا تعود بعد حذفها."
          ok="احذفها نهائيًا"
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
