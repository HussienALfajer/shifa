// The bar under the visit: signing, what can still be done, and the way back from an old day.
import { Button } from '@shifa/ui';
import { DOCTOR } from './examples.ts';
import { wrongSince } from './past.ts';
import type { Reading } from './use-reading.ts';

const LOOK = 'v-bar border-border-default bg-bg-surface text-caption text-text-muted';
export function VisitBar({
  reading,
  old,
  bare,
  inFile,
  signed,
  readOnly,
  assisting,
  account,
  blocked,
  onSign,
}: {
  reading: Reading;
  /** The old day that is looked at. */
  old: string | undefined;
  /** Why that day shows nothing. */
  bare: string;
  inFile: boolean;
  signed: boolean;
  readOnly: boolean;
  assisting: boolean;
  account: boolean;
  /** Why signing has to wait. */
  blocked: string | undefined;
  onSign: () => void;
}) {
  const { release, changed, fresh, show } = reading;
  if (old) {
    const wrong = [...new Set(wrongSince(reading.live, old).map((e) => e.n))];
    return (
      <section aria-label="يوم سابق" className={LOOK}>
        <Button
          size="lg"
          onClick={() => {
            reading.setDay(undefined);
          }}
        >
          عد إلى اليوم
        </Button>
        <span>
          {`ترى الفم كما كان في ${old}، للقراءة فقط. ${bare}`}
          {wrong.length > 0 ? ` كان عليه سجل أُنهي بعدها لأنه خطأ: السن ${wrong.join('، ')}.` : ''}
        </span>
      </section>
    );
  }
  if (inFile) return null;
  const sent = account
    ? 'أُرسل المخطط إلى المريض. تفاصيله في «ما يراه المريض» في الملاحظة.'
    : 'حُفظ المخطط، ويظهر للمريض حين يربط حسابه.';
  const words = signed
    ? changed
      ? 'تغيّر الفم بعد الإرسال، وعند المريض النسخة القديمة.'
      : release.state === 'sent'
        ? sent
        : 'وُقّعت الزيارة، فلا يتغير ما سُجّل فيها. ما يستجد يُسجَّل في الزيارة القادمة.'
    : readOnly
      ? `زيارة ${DOCTOR}`
      : assisting
        ? `ما تسجّلينه يحمل اسمك، وتؤكده ${DOCTOR} حين توقّع الزيارة.`
        : (blocked ?? 'راجع ما سجّلته ثم وقّع. بعد التوقيع لا يُعدَّل.');
  return (
    <section aria-label="إنهاء الزيارة" className={LOOK}>
      {readOnly || assisting ? null : (
        <Button
          variant="primary"
          size="lg"
          startIcon="check"
          disabled={blocked !== undefined}
          onClick={onSign}
        >
          توقيع
        </Button>
      )}
      {!readOnly && !assisting && fresh.length > 0 ? (
        <Button
          size="lg"
          onClick={() => {
            show({ what: 'note' });
          }}
        >
          {`أضف إلى الملاحظة (${String(fresh.length)})`}
        </Button>
      ) : null}
      {signed && (release.state !== 'sent' || changed) ? (
        <Button
          variant="primary"
          size="lg"
          onClick={() => {
            show({ what: 'send' });
          }}
        >
          {release.state === 'none' ? 'أرسل المخطط إلى المريض' : 'أرسل المخطط من جديد'}
        </Button>
      ) : null}
      <span>{words}</span>
    </section>
  );
}
