// The short pages around the plan in the patient's app: the code, the lock, an offer that changed
// meanwhile, the end, and what stands above the plan in each state.
import { useState } from 'react';
import { DOCTOR, type Item } from './model.ts';
import type { AppCase } from './phone-app.tsx';
import { Band, CLINIC, Go, Message, Phone } from './phone-parts.tsx';

export function Lock({
  big,
  onBack,
  onOk,
}: {
  big: boolean;
  onBack: () => void;
  onOk: () => void;
}) {
  return (
    <Phone
      title="تأكيد ردك"
      big={big}
      onBack={onBack}
      foot={<Go onClick={onOk}>أكّد ببصمتك أو قفل هاتفك</Go>}
    >
      <Message icon="user" title="نتأكد أنك أنت">
        طلبتَ قفل ملفك الطبي، فنسألك مرة أخرى قبل إرسال ردك. لم يُرسل شيء بعد.
      </Message>
    </Phone>
  );
}
export function Code({
  big,
  onBack,
  onOk,
}: {
  big: boolean;
  onBack: () => void;
  onOk: () => void;
}) {
  const [code, setCode] = useState('');
  const [again, setAgain] = useState(false);
  return (
    <Phone
      title="أثبت رقمك"
      big={big}
      onBack={onBack}
      foot={
        <Go disabled={code.length < 6} onClick={onOk}>
          تابع إلى الخطة
        </Go>
      }
    >
      <label className="pb-code">
        <span>الرمز من 6 أرقام الذي وصلك على واتساب</span>
        <input
          inputMode="numeric"
          autoComplete="one-time-code"
          dir="ltr"
          maxLength={6}
          value={code}
          onChange={(e) => {
            setCode(e.target.value.replace(/\D/g, ''));
          }}
        />
      </label>
      <Go
        soft
        disabled={again}
        onClick={() => {
          setAgain(true);
        }}
      >
        {again ? 'أُرسل رمز جديد' : 'لم يصل؟ أرسله من جديد'}
      </Go>
    </Phone>
  );
}
export function Late({
  big,
  expired,
  until,
  onBack,
  onNew,
}: {
  big: boolean;
  expired: boolean;
  until: string;
  onBack: () => void;
  onNew: () => void;
}) {
  return (
    <Phone
      title="خطة العلاج"
      big={big}
      onBack={onBack}
      foot={expired ? undefined : <Go onClick={onNew}>اعرض الأحدث</Go>}
    >
      <Message icon="info" title="لم يُرسل ردك">
        {expired
          ? `انتهى هذا العرض يوم ${until} قبل أن ترسل ردك. اطلب من العيادة عرضًا جديدًا إن كنت تريد العلاج.`
          : 'أرسل طبيبك عرضًا أحدث وأنت تقرأ هذا. نُبقي اختياراتك لما لم يتغيّر، فراجعها ثم أرسلها.'}
      </Message>
    </Phone>
  );
}
export interface What {
  /** Something is accepted after this answer. */
  some: boolean;
  /** The appointment of a treatment that was taken back. */
  back: string | null;
}
export function Sent({
  big,
  title,
  what,
  onPlan,
}: {
  big: boolean;
  title: string;
  what: What;
  onPlan: () => void;
}) {
  return (
    <Phone title={title} big={big} foot={<Go onClick={onPlan}>اعرض الخطة</Go>}>
      <Message icon="check-circle" title="وصل ردك إلى العيادة">
        {what.back
          ? `الموعد ${what.back} ما زال محجوزًا. اتصل بالعيادة إن أردت إلغاءه.`
          : what.some
            ? 'ردك لا يحجز موعدًا ولا يدفع شيئًا. لتحجز اتصل بالعيادة، أو انتظر اتصالها.'
            : 'لم تقبل أي علاج، فلن يبدأ شيء. يمكنك أن تغيّر ردك قبل آخر يوم في العرض.'}
      </Message>
    </Phone>
  );
}
export function Shown({
  id,
  items,
  until,
  changing,
  seen,
}: {
  id: AppCase;
  items: readonly Item[];
  until: string;
  changing: boolean;
  seen: 'again' | 'late' | null;
}) {
  const offered = items.some((i) => i.state === 'offered');
  const band = (() => {
    if (id === 'offline')
      return <Band>لا اتصال. ترى ما حُفظ على هاتفك اليوم 09:12. الرد يحتاج اتصالًا.</Band>;
    if (id === 'other') return <Band>هذه خطة أبيك. تقرؤها، والرد عليها له وحده من هاتفه.</Band>;
    if (id === 'expired')
      return (
        <Band tone="warning">
          انتهى هذا العرض يوم 10/12/2026، فلم يعد يمكن قبوله. اطلب من العيادة عرضًا جديدًا إن كنت تريد
          العلاج.
        </Band>
      );
    if (id === 'newer')
      return (
        <Band tone="warning">
          غيّرت العيادة هذا العرض، فلم يعد يمكن الرد عليه. اطلب العرض الجديد من العيادة.
        </Band>
      );
    if (id === 'stopped')
      return (
        <Band tone="warning">أوقفت العيادة هذه الخطة يوم 20/01/2027. ما أُنجز منها باقٍ هنا.</Band>
      );
    if (id === 'completed') return <Band tone="success">أُنجز كل ما قبلته في هذه الخطة.</Band>;
    if (seen === 'late' && offered)
      return <Band>هذا أحدث عرض من طبيبك. اختياراتك باقية لكنها لم تُرسل. راجع ما تغيّر.</Band>;
    if (seen === 'again' && offered)
      return <Band>هذا أحدث عرض من طبيبك. ما قبلته من قبل باقٍ بسعره، ونسألك عن الباقي فقط.</Band>;
    if (changing) return <Band>غيّر ما تريد ثم أرسل. لا يتغير شيء قبل أن ترسل.</Band>;
    if (id === 'child' && offered) return <Band>أنت ترد عن طفلك لأنه دون 18 سنة.</Band>;
    if (offered) return null;
    return (
      <Band tone="success">وصل ردك إلى العيادة. يمكنك تغييره ما دام العلاج لم يُنجز ولم يُحسب.</Band>
    );
  })();
  return (
    <>
      <p className="pa-quiet">{`${DOCTOR} · ${CLINIC}`}</p>
      {offered && id !== 'newer' ? (
        <p>
          {items.some((i) => i.state === 'accepted' || i.state === 'done')
            ? 'ما لم تقبله بعد صالح حتى'
            : 'صالحة حتى'}{' '}
          <b>{until}</b>
        </p>
      ) : null}
      {band}
    </>
  );
}
