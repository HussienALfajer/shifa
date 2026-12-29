// The patient's app in every state of «خطة العلاج».
import type { Case } from './frame.tsx';
import { type AppCase, PhoneApp } from './phone-app.tsx';

const app = (id: AppCase, name: string, big = false): Case => ({
  id: `app-${id}${big ? '-big' : ''}`,
  name,
  draw: () => <PhoneApp id={id} big={big} />,
});
export const PHONE: readonly Case[] = [
  app('file', 'خطة جديدة في «ملفي»'),
  app('offered', 'تنتظر رده'),
  app('choice', 'الاختيار بين حلّين'),
  app('last', 'الصفحة الأخيرة قبل التأكيد'),
  app('lock', 'يُطلب القفل من جديد'),
  app('sent', 'وصل رده'),
  app('accepted', 'قبلها'),
  app('change', 'يغيّر رده'),
  app('take-back', 'يتراجع عن علاج محجوز'),
  app('part', 'أُنجز بعضها'),
  app('completed', 'اكتملت'),
  app('expired', 'انتهى العرض'),
  app('late', 'تغيّر العرض وهو يقرأ'),
  app('late-expired', 'انتهى العرض قبل أن يرسل'),
  app('again', 'وصل عرض أحدث'),
  app('newer', 'عرض أحدث لم يُرسل'),
  app('withdrawn', 'سحبها الطبيب'),
  app('stopped', 'أوقفتها العيادة'),
  app('other', 'خطة بالغ آخر، قراءة فقط'),
  app('child', 'أم ترد عن طفلها'),
  app('unproven', 'هاتف لم يُثبت برمز'),
  app('code', 'رمز إثبات الرقم'),
  app('loading', 'تُفتح'),
  app('offline', 'لا اتصال'),
  app('lost', 'انقطع الاتصال عند التأكيد'),
  app('error', 'تعذّر الفتح'),
  app('offered', 'خط كبير: تنتظر رده', true),
  app('last', 'خط كبير: الصفحة الأخيرة', true),
];
