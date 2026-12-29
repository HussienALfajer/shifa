// The drawings of B-02, one address for each state.

import { CONSENTS, HANDED, TEXTS } from './consent-cases.tsx';
import { type Case, Preview } from './frame.tsx';
import { MONEY } from './money-cases.tsx';
import { PHONE } from './phone-cases.tsx';
import { PlanScreen } from './plan-screen.tsx';
import { AppAnswers, DeskHome, ReceptionPlan } from './reception.tsx';
import { Services } from './services.tsx';

const PLAN: readonly Case[] = [
  { id: 'draft', name: 'خطة يكتبها الطبيب', draw: () => <PlanScreen id="draft" /> },
  { id: 'none', name: 'مريض بلا خطة', draw: () => <PlanScreen id="none" /> },
  { id: 'make', name: 'خطة جديدة من المخطط', draw: () => <PlanScreen id="none" first="make" /> },
  { id: 'add', name: 'إضافة علاج', draw: () => <PlanScreen id="draft" first="add" /> },
  { id: 'discount', name: 'حسم', draw: () => <PlanScreen id="draft" first="off" /> },
  { id: 'offer', name: 'عرض الخطة', draw: () => <PlanScreen id="draft" first="offer" /> },
  { id: 'offered', name: 'معروضة تنتظر المريض', draw: () => <PlanScreen id="offered" /> },
  {
    id: 'answer',
    name: 'رد المريض وتوقيعه',
    draw: () => <PlanScreen id="offered" first="answer" />,
  },
  {
    id: 'answer-minor',
    name: 'رد ولي أمر طفل',
    draw: () => <PlanScreen id="minor" first="answer" />,
  },
  { id: 'accepted', name: 'مقبولة كلها، من التطبيق', draw: () => <PlanScreen id="accepted" /> },
  { id: 'part', name: 'مقبولة جزئيًا وبدأ العلاج', draw: () => <PlanScreen id="part" /> },
  { id: 'paper', name: 'طباعة العرض', draw: () => <PlanScreen id="offered" first="paper" /> },
  { id: 'send', name: 'إرسالها إلى التطبيق', draw: () => <PlanScreen id="offered" first="send" /> },
  {
    id: 'no-account',
    name: 'المريض بلا حساب',
    draw: () => <PlanScreen id="no-account" first="send" />,
  },
  { id: 'newer', name: 'عند المريض عرض أقدم', draw: () => <PlanScreen id="newer" /> },
  { id: 'expired', name: 'انتهى العرض', draw: () => <PlanScreen id="expired" /> },
  { id: 'impossible', name: 'قُلع سن في الخطة', draw: () => <PlanScreen id="impossible" /> },
  { id: 'declined', name: 'رفضها المريض', draw: () => <PlanScreen id="declined" /> },
  { id: 'completed', name: 'اكتملت', draw: () => <PlanScreen id="completed" /> },
  {
    id: 'make-held',
    name: 'خطة ثانية وأسنانها في الأولى',
    draw: () => <PlanScreen id="draft" first="make" />,
  },
  {
    id: 'add-outside',
    name: 'إضافة علاج خارج الزيارة',
    draw: () => <PlanScreen id="outside" first="add" />,
  },
  {
    id: 'discount-limit',
    name: 'حسم فوق المسموح',
    draw: () => <PlanScreen id="limit" first="off" />,
  },
  { id: 'stopped', name: 'خطة متوقفة', draw: () => <PlanScreen id="stopped" /> },
  { id: 'several', name: 'للمريض عدة خطط', draw: () => <PlanScreen id="several" /> },
  { id: 'left', name: 'غادر طبيبها العيادة', draw: () => <PlanScreen id="left" /> },
  { id: 'conflict', name: 'عدّلها اثنان', draw: () => <PlanScreen id="conflict" /> },
  { id: 'read', name: 'طبيب من اختصاص آخر يقرأ', draw: () => <PlanScreen id="read" /> },
  { id: 'no-prices', name: 'المساعدة، دون أسعار', draw: () => <PlanScreen id="no-prices" /> },
  { id: 'loading', name: 'تُفتح', draw: () => <PlanScreen id="loading" /> },
  { id: 'error', name: 'تعذّر الفتح', draw: () => <PlanScreen id="error" /> },
  { id: 'denied', name: 'لا يحق له رؤيتها', draw: () => <PlanScreen id="denied" /> },
];
const DESK: readonly Case[] = [
  { id: 'desk', name: 'الخطة عند الاستقبال', draw: () => <ReceptionPlan id="part" /> },
  { id: 'desk-offered', name: 'لم يردّ المريض بعد', draw: () => <ReceptionPlan id="offered" /> },
  { id: 'desk-missed', name: 'لم يحضر موعده', draw: () => <ReceptionPlan id="no-show" /> },
  {
    id: 'desk-book',
    name: 'الحجز من الخطة',
    draw: () => <ReceptionPlan id="accepted" first="book" />,
  },
  { id: 'desk-expired', name: 'عرض انتهى', draw: () => <ReceptionPlan id="expired" /> },
  { id: 'desk-none', name: 'لا عرض بعد', draw: () => <ReceptionPlan id="none" /> },
  { id: 'home', name: 'العدد في الرئيسية', draw: () => <DeskHome /> },
  { id: 'answers', name: 'ردود جديدة من التطبيق', draw: () => <AppAnswers empty={false} /> },
  { id: 'answers-none', name: 'لا ردود تنتظر', draw: () => <AppAnswers empty /> },
];
const LIST: readonly Case[] = [
  { id: 'list', name: 'علاجات العيادة وأسعارها', draw: () => <Services id="usual" /> },
  { id: 'list-pick', name: 'الاختيار من قائمة شفاء', draw: () => <Services id="pick" /> },
  { id: 'list-empty', name: 'عيادة لم تبدأ بعد', draw: () => <Services id="empty" /> },
];
/** The owner sees the drawings in three groups: a build may stop at one of them. */
const UPTO = Number(import.meta.env['VITE_UPTO'] ?? 3);
export function PlansPage(props: {
  theme: 'light' | 'dark';
  onTheme: (t: 'light' | 'dark') => void;
}) {
  return (
    <Preview
      {...props}
      groups={[
        { id: 'plan', name: 'الخطة', cases: PLAN },
        { id: 'desk', name: 'الاستقبال', cases: DESK },
        { id: 'list', name: 'الأسعار', cases: LIST },
        ...(UPTO >= 2
          ? [
              { id: 'money', name: 'الحساب', cases: MONEY },
              { id: 'consent', name: 'الموافقات', cases: CONSENTS },
              { id: 'handed', name: 'عند المريض', cases: HANDED },
              { id: 'texts', name: 'النصوص', cases: TEXTS },
            ]
          : []),
        ...(UPTO >= 3 ? [{ id: 'app', name: 'التطبيق', cases: PHONE }] : []),
      ]}
    />
  );
}
