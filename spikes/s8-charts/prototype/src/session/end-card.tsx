// The end of a session: the closing questions, the result for who runs it, and the file to send.
import { useState } from 'react';
import { QUESTIONS, type Result, report, type Session } from './log.ts';
import { tasksFor } from './tasks.ts';

const WORD: Readonly<Record<Result, string>> = {
  right: 'صحيحة',
  helped: 'صحيحة بمساعدة',
  wrong: 'غير مطابقة',
  'gave-up': 'تُركت',
  'timed-out': 'انتهى وقتها',
};
const DANGER = {
  'wrong-tooth': 'سن غير المطلوب',
  'wrong-side': 'جهة غير المطلوبة',
  'missing-or-extracted': 'خلط بين المفقود والمخلوع',
} as const;

export function EndCard({
  session,
  onAnswer,
  onNew,
}: {
  session: Session;
  onAnswer: (i: number, text: string) => void;
  onNew: () => void;
}) {
  const [copied, setCopied] = useState<'yes' | 'no' | undefined>(undefined);
  const [sure, setSure] = useState(false);
  const text = report(session);
  const name = `shifa-s8-${session.code}.json`;
  const tasks = tasksFor(session.code);
  return (
    <section className="session-card session-end">
      <h1>انتهت المهام. شكرًا لك.</h1>
      <p>خمسة أسئلة أخيرة. اكتب الجواب بكلمات الطبيب نفسه، دون أسماء ودون معلومات عن مرضى.</p>
      {QUESTIONS.map((q, i) => (
        <label key={q}>
          <span>{q}</span>
          <textarea
            rows={2}
            value={session.answers[i] ?? ''}
            onChange={(e) => {
              onAnswer(i, e.target.value);
            }}
          />
        </label>
      ))}
      <div className="session-acts">
        <button
          type="button"
          className="session-go"
          onClick={() => {
            navigator.clipboard.writeText(text).then(
              () => {
                setCopied('yes');
              },
              () => {
                setCopied('no');
              },
            );
          }}
        >
          انسخ النتيجة
        </button>
        <a
          className="session-quiet"
          download={name}
          href={`data:application/json;charset=utf-8,${encodeURIComponent(text)}`}
        >
          نزّلها ملفًا
        </a>
        <button
          type="button"
          className="session-quiet"
          data-sure={sure}
          onClick={() => {
            if (sure) onNew();
            else setSure(true);
          }}
        >
          {sure ? 'ستُمحى هذه النتيجة. اضغط ثانية' : 'جلسة جديدة'}
        </button>
      </div>
      <p aria-live="polite" className="session-note">
        {copied === 'yes'
          ? 'نُسخت النتيجة. الصقها في رسالة إلى المشروع.'
          : copied === 'no'
            ? 'لم يسمح المتصفح بالنسخ. حدّد النص في الأسفل وانسخه بيدك.'
            : 'أرسل النتيجة قبل أن تبدأ جلسة جديدة.'}
      </p>
      <details>
        <summary>النتيجة لمدير الجلسة</summary>
        <table>
          <tbody>
            {session.log.map((e) => (
              <tr key={e.task}>
                <th scope="row">{tasks.find((t) => t.id === e.task)?.say}</th>
                <td>
                  {WORD[e.result]}
                  {e.hazards.map((h) => (
                    <b key={h}>{DANGER[h]}</b>
                  ))}
                </td>
                <td>{`${String(e.seconds)} ثانية`}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <textarea readOnly dir="ltr" rows={6} value={text} aria-label="نص النتيجة" />
      </details>
    </section>
  );
}
