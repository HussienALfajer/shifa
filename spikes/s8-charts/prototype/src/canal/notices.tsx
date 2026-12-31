// What stands above the canals: who reads, no network, a long pause, and the two questions that must be
// answered before one goes on.
import { Button, Callout } from '@shifa/ui';
import { Line } from '../plans/frame.tsx';
import { Clash } from './asks.tsx';
import { answered, OTHER, type Work, written } from './model.ts';

export type Notice = 'late' | 'offline';
export function Notices({
  work,
  reads,
  notices,
  onWork,
}: {
  work: Work;
  reads: 'signed' | 'other' | undefined;
  notices: readonly Notice[];
  onWork: (w: Work) => void;
}) {
  const asks = reads === undefined ? (work.asks ?? []) : [];
  const consent = (words: string) => {
    onWork(answered({ ...work, consent: words }, 'consent'));
  };
  return (
    <>
      {reads === 'signed' ? (
        <Callout title="وُقّعت الزيارة، فلا تتغير هذه الجلسة">
          إن وجدت قيمة خاطئة فصحّحها في الزيارة القادمة. تبقى القديمة مقروءة وعليها السبب.
        </Callout>
      ) : null}
      {reads === 'other' ? (
        <Callout title="تقرأ العلاج ولا تعدّله">
          يكتبه طبيب الأسنان، ومن يأذن له من المساعدين.
        </Callout>
      ) : null}
      {notices.includes('offline') ? (
        <Callout tone="warning" icon="wifi-slash" title="لا شبكة الآن، والتسجيل مستمر">
          ما تكتبه محفوظ مشفّرًا على هذا الجهاز ويُرسل وحده. إن ضغطت «اكتمل» الآن أُضيف إلى الحساب حين
          تعود الشبكة، مرة واحدة.
        </Callout>
      ) : null}
      {notices.includes('late') && work.phase === 'open' ? (
        <Callout tone="warning" title="لم يكتمل منذ 44 يومًا">
          آخر جلسة في 22/11/2026. لا يتصل النظام بالمريض وحده.
        </Callout>
      ) : null}
      {asks.includes('consent') ? (
        <Callout
          tone="warning"
          title="سحب المريض موافقته بعد الجلسة الأولى"
          action={
            <span className="v-acts">
              <Button
                size="sm"
                onClick={() => {
                  consent('وقّع المريض من جديد');
                }}
              >
                وقّع من جديد
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  consent('تابعت د. سمر العلي دون موافقة');
                }}
              >
                تابع دون موافقة
              </Button>
            </span>
          }
        >
          سحبها في 02/01/2027. نسألك مرة واحدة: ما تختاره يبقى حتى يكتمل العلاج، ويُحفظ معه اسمك.
        </Callout>
      ) : null}
      {work.consent ? (
        <Line icon="info">{`سحب المريض موافقته في 02/01/2027. ${work.consent}، 05/01/2027.`}</Line>
      ) : null}
      {asks.includes('clash') ? (
        <Clash
          onPick={(mine) => {
            onWork(
              answered(
                {
                  ...work,
                  canals: work.canals.map((c) =>
                    c.name !== 'MB'
                      ? c
                      : mine
                        ? written(written(c, 'length', '19', OTHER), 'length', '20')
                        : written(written(c, 'length', '20'), 'length', '19', OTHER),
                  ),
                },
                'clash',
              ),
            );
          }}
        />
      ) : null}
    </>
  );
}
