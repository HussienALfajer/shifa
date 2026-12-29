// Sending the offered plan to the patient's app, and what became of it.
import {
  Badge,
  Button,
  Callout,
  Card,
  CardBody,
  CardHeader,
  Dialog,
  DialogContent,
} from '@shifa/ui';
import { closes } from './frame.tsx';
import { DOCTOR, type Plan } from './model.ts';
import { PhonePlan } from './phone-plan.tsx';

export function SendPlan({
  plan,
  account,
  onSend,
  onClose,
}: {
  plan: Plan;
  account: boolean;
  onSend: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={closes(onClose)}>
      <DialogContent
        title="إرسال الخطة إلى تطبيق المريض"
        description="هكذا يراها. لا يصله تشخيصك ولا ملاحظاتك."
        closeLabel="إغلاق"
      >
        <div className="v-form">
          {account ? null : (
            <Callout tone="warning" title="لم يربط المريض حسابًا بعد">
              تُحفظ الخطة، وتظهر له حين يربط ملفه. يمكنك طباعتها له الآن.
            </Callout>
          )}
          <div className="v-phone pa" role="group" aria-label="كما يراها المريض">
            <h2>خطة العلاج</h2>
            <p className="pa-quiet">{`${DOCTOR} · صالحة حتى ${plan.until ?? ''}`}</p>
            <PhonePlan items={plan.items} />
          </div>
          <div className="v-acts v-foot">
            <Button variant="primary" onClick={onSend}>
              {account ? 'أرسلها إلى المريض' : 'احفظها للمريض'}
            </Button>
            <Button variant="ghost" onClick={onClose}>
              ليس الآن
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
const WORDS = {
  sent: ['أُرسلت إلى المريض اليوم. لم يفتحها بعد.', 'أُرسلت', 'info'],
  opened: ['أُرسلت إلى المريض 29/12/2026، وفتحها. لم يردّ على كل ما فيها.', 'فتحها', 'info'],
  kept: ['محفوظة. يراها المريض حين يربط حسابه بملفه.', 'بلا حساب', 'warning'],
  answered: ['ردّ المريض من التطبيق 29/12/2026 الساعة 18:40.', 'وصل رده', 'success'],
  newer: ['عند المريض العرض السابق. لا يستطيع قبوله بعد أن عُرض غيره.', 'لم يُرسل الجديد', 'warning'],
  withdrawn: ['سُحبت الخطة من التطبيق.', 'مسحوبة', 'neutral'],
} as const;
export function InApp({
  state,
  onSend,
  onWithdraw,
}: {
  state: keyof typeof WORDS | undefined;
  onSend: () => void;
  onWithdraw: () => void;
}) {
  const w = state ? WORDS[state] : undefined;
  return (
    <Card>
      <CardHeader
        title="في تطبيق المريض"
        actions={w ? <Badge tone={w[2]}>{w[1]}</Badge> : undefined}
      />
      <CardBody>
        <div className="b2-stack">
          <p className="text-caption text-text-muted">
            {w ? w[0] : 'لم تُرسل. حين ترسلها يراها المريض بأسعارها ويستطيع قبولها من هاتفه.'}
          </p>
          <div className="v-acts">
            {state && !['newer', 'withdrawn'].includes(state) ? (
              <Button size="sm" onClick={onWithdraw}>
                اسحبها من التطبيق
              </Button>
            ) : (
              <Button size="sm" onClick={onSend}>
                {state === 'newer' ? 'أرسل العرض الجديد' : 'أرسلها إلى المريض'}
              </Button>
            )}
          </div>
        </div>
      </CardBody>
    </Card>
  );
}
