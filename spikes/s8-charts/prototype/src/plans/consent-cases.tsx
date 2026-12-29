// The consents of B-02's drawings.

import { AdminTexts } from './admin-texts.tsx';
import { Consents } from './consent.tsx';
import { ConsentPage } from './consent-page.tsx';
import { ConsentView } from './consent-view.tsx';
import type { Case } from './frame.tsx';
import { ClinicTexts } from './texts.tsx';
import { Today } from './today.tsx';

export const CONSENTS: readonly Case[] = [
  { id: 'consents', name: 'موافقات المريض', draw: () => <Consents id="list" /> },
  { id: 'consent-new', name: 'موافقة جديدة', draw: () => <Consents id="start" /> },
  { id: 'consent-no-text', name: 'لا نص لهذا النوع', draw: () => <Consents id="no-text" /> },
  { id: 'consent-paper', name: 'على الورق: الطباعة', draw: () => <Consents id="paper" /> },
  {
    id: 'consent-photo',
    name: 'على الورق: إرفاق الصورة',
    draw: () => <Consents id="paper-back" />,
  },
  { id: 'consent-refused', name: 'رفض المريض', draw: () => <Consents id="refuse" /> },
  { id: 'consent-withdraw', name: 'سحب المريض موافقته', draw: () => <Consents id="withdraw" /> },
  { id: 'consent-cancel', name: 'وقّع المريض الخطأ', draw: () => <Consents id="cancel" /> },
  { id: 'warn', name: 'تم اليوم: لا موافقة', draw: () => <Today id="consent" first="ask" /> },
  {
    id: 'warn-refused',
    name: 'تم اليوم: رفضها المريض',
    draw: () => <Today id="refused" first="ask" />,
  },
  {
    id: 'warn-withdrawn',
    name: 'تم اليوم: سحبها المريض',
    draw: () => <Today id="withdrawn" first="ask" />,
  },
  { id: 'warn-old', name: 'تم اليوم: موافقة قديمة', draw: () => <Today id="old" first="ask" /> },
  {
    id: 'warn-offline',
    name: 'تم اليوم: دون اتصال',
    draw: () => <Today id="consent-offline" first="ask" />,
  },
  { id: 'view', name: 'موافقة موقّعة', draw: () => <ConsentView id="signed" /> },
  { id: 'view-paper', name: 'موقّعة على الورق', draw: () => <ConsentView id="paper" /> },
  { id: 'view-withdrawn', name: 'موافقة مسحوبة', draw: () => <ConsentView id="withdrawn" /> },
  { id: 'view-cancelled', name: 'موافقة ملغاة', draw: () => <ConsentView id="cancelled" /> },
];
export const HANDED: readonly Case[] = [
  { id: 'page', name: 'المريض يقرأ', draw: () => <ConsentPage id="read" /> },
  { id: 'page-sign', name: 'المريض يوقّع', draw: () => <ConsentPage id="sign" /> },
  { id: 'page-guardian', name: 'ولي أمر طفل يوقّع', draw: () => <ConsentPage id="guardian" /> },
  { id: 'page-unable', name: 'لا يستطيع التوقيع', draw: () => <ConsentPage id="unable" /> },
  { id: 'page-offline', name: 'انقطع الاتصال', draw: () => <ConsentPage id="offline" /> },
  { id: 'page-left', name: 'لم يوقّع', draw: () => <ConsentPage id="left" /> },
  { id: 'page-thanks', name: 'وقّع', draw: () => <ConsentPage id="thanks" /> },
  { id: 'page-locked', name: 'فتح شفاء في نافذة أخرى', draw: () => <ConsentPage id="locked" /> },
  { id: 'page-back', name: 'استعادة الجهاز', draw: () => <ConsentPage id="back" /> },
];
export const TEXTS: readonly Case[] = [
  { id: 'texts', name: 'العيادة: نصوص شفاء مخفية', draw: () => <ClinicTexts id="usual" /> },
  { id: 'texts-ready', name: 'العيادة: نصوص شفاء مفتوحة', draw: () => <ClinicTexts id="ready" /> },
  { id: 'texts-edit', name: 'العيادة: كتابة نص', draw: () => <ClinicTexts id="edit" /> },
  {
    id: 'texts-versions',
    name: 'العيادة: النسخ السابقة',
    draw: () => <ClinicTexts id="versions" />,
  },
  { id: 'admin-texts', name: 'إدارة شفاء: النصوص الستة', draw: () => <AdminTexts id="usual" /> },
  { id: 'admin-review', name: 'إدارة شفاء: تسجيل مراجعة', draw: () => <AdminTexts id="review" /> },
];
