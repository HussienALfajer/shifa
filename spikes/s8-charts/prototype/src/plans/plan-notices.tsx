// What stands above a plan when something about it is not usual.
import { Button, Callout } from '@shifa/ui';
import type { Plan } from './model.ts';
import type { PlanCase } from './plan-cases.ts';

export function Notices({
  id,
  plan,
  clash,
  edits,
  onNewer,
  onUndo,
}: {
  id: PlanCase;
  plan: Plan;
  clash: boolean;
  edits: boolean;
  onNewer: () => void;
  onUndo: () => void;
}) {
  return (
    <>
      {clash ? (
        <Callout
          tone="warning"
          title="عدّل د. كريم الأحمد هذه الخطة قبل دقيقة"
          action={
            <Button size="sm" onClick={onNewer}>
              افتح النسخة الأحدث
            </Button>
          }
        >
          لم يُحفظ تعديلك الأخير: حسم 10% على تاج زيركون 46. راجع النسخة الأحدث ثم أعده إن بقي لازمًا.
        </Callout>
      ) : null}
      {id === 'left' ? (
        <Callout title="غادرت د. سمر العلي العيادة" action={<Button size="sm">تولَّ الخطة</Button>}>
          ما قبله المريض باقٍ بأسعاره. يتولى الخطة طبيب أسنان آخر ليكملها، ويُحفظ اسمه عليها.
        </Callout>
      ) : null}
      {plan.state === 'expired' ? (
        <Callout tone="warning" title="انتهى العرض في 10/12/2026 ولم يردّ المريض">
          لا يستطيع قبوله الآن. قدّم له عرضًا جديدًا بأسعار اليوم.
        </Callout>
      ) : null}
      {id === 'impossible' ? (
        <Callout tone="danger" title="قُلع السن 46، وفي الخطة علاجان عليه">
          التاج لم يُحسب بعد، فخرج من المجموع. المعالجة اللبّية محسوبة في اتفاق التقسيط، فتبقى في
          الحساب حتى يخفّض المحاسب الفاتورة. وصله تنبيه بذلك.
        </Callout>
      ) : null}
      {edits ? (
        <Callout
          title="تعدّل الخطة، ولم تقدّم تعديلك للمريض بعد"
          action={
            <Button size="sm" onClick={onUndo}>
              تراجع عن التعديل
            </Button>
          }
        >
          ما قبله المريض يبقى بسعره. يُسأل عن الجديد وعما تغيّر فقط، بعرض له رقم جديد.
        </Callout>
      ) : null}
    </>
  );
}
