// An answer given aloud, compared by whoever runs the session: first the screen is turned away
// from the doctor, then every site is ticked.
import { useState } from 'react';
import type { Aloud } from './log.ts';
import type { Site } from './tasks.ts';

export function JudgeCard({
  answer,
  onJudge,
}: {
  answer: readonly Site[];
  onJudge: (aloud: Aloud) => void;
}) {
  const [open, setOpen] = useState(false);
  const [said, setSaid] = useState<readonly string[]>([]);
  const [other, setOther] = useState(false);
  if (!open) {
    return (
      <section className="session-card">
        <h1>لمدير الجلسة: أدِر الشاشة نحوك، ثم أظهر الجواب.</h1>
        <button
          type="button"
          className="session-go"
          onClick={() => {
            setOpen(true);
          }}
        >
          أظهر الجواب
        </button>
      </section>
    );
  }
  return (
    <section className="session-card">
      <h1>علّم كل موضع ذكره الطبيب</h1>
      <p>
        إذا ذكر رقم السن والجهة فقط، فاسأله: «في أي طرف منه؟». الحرفان بين قوسين هما ما قد يقوله
        الطبيب بالإنجليزية.
      </p>
      {answer.map(({ id, words }) => (
        <label key={id} className="session-tick">
          <input
            type="checkbox"
            checked={said.includes(id)}
            onChange={(e) => {
              setSaid(e.target.checked ? [...said, id] : said.filter((x) => x !== id));
            }}
          />
          <span>{words}</span>
        </label>
      ))}
      <label className="session-tick">
        <input
          type="checkbox"
          checked={other}
          onChange={(e) => {
            setOther(e.target.checked);
          }}
        />
        <span>ذكر أيضًا موضعًا ليس في هذه القائمة</span>
      </label>
      <button
        type="button"
        className="session-go"
        onClick={() => {
          onJudge({ missing: answer.map((a) => a.id).filter((id) => !said.includes(id)), other });
        }}
      >
        سجّل الجواب
      </button>
    </section>
  );
}
