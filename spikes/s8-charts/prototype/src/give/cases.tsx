// The drawings of the handouts, the dental templates and their lists (B-03c 10 to 19).
import type { Case } from '../plans/frame.tsx';
import { AdminHandouts, AdminQuestions, AdminRx } from './admin.tsx';
import { Give, type GiveCase } from './give.tsx';
import { OwnTexts } from './own-texts.tsx';
import { HandoutPhone, type PhoneCase } from './phone.tsx';
import { Rx, type RxCase } from './rx.tsx';
import { DeskPapers, FilePapers, SignGive } from './where.tsx';

const give = (id: GiveCase, name: string): Case => ({
  id: id === 'offer' ? 'give' : `give-${id}`,
  name,
  draw: () => <Give id={id} />,
});
export const GIVING: readonly Case[] = [
  give('offer', 'بعد عمل اليوم: تعليمتان'),
  give('given', 'أُعطيت واحدة'),
  give('back', 'أُلغيت: أُعطيت لمريض آخر'),
  give('cancelled', 'أُلغيت لسبب آخر'),
  give('failed', 'لم تصل إلى الخادم'),
  give('cut', 'بعد القلع وحده'),
  give('between', 'بعد جلسة سحب عصب'),
  give('canal', 'بعد اكتمال سحب العصب'),
  give('child', 'المريض طفل'),
  give('own', 'نص العيادة، وفيه قسم فارغ'),
  give('hidden', 'لا نص بعد'),
  give('no-account', 'المريض بلا حساب'),
  give('app-off', 'التطبيق موقوف للتعليمات'),
  give('offline', 'دون اتصال'),
  { id: 'give-sign', name: 'عند التوقيع', draw: () => <SignGive /> },
  { id: 'desk-papers', name: 'أوراق اليوم عند الاستقبال', draw: () => <DeskPapers /> },
  { id: 'file-papers', name: 'في السجل وتاريخ السن', draw: () => <FilePapers /> },
];
const phone = (id: PhoneCase, name: string, big = false): Case => ({
  id: `phone-${id}${big ? '-big' : ''}`,
  name,
  draw: () => <HandoutPhone id={id} big={big} />,
});
export const PHONES: readonly Case[] = [
  phone('open', 'المريض يقرؤها'),
  phone('list', 'في «ملفي»'),
  phone('child', 'أم تقرؤها عن طفلها'),
  phone('back', 'أُعطيت له خطأً فخرجت من ملفه'),
  phone('cancelled', 'ألغتها العيادة، وبقيت مقروءة'),
  phone('offline', 'دون اتصال، وفُتحت من قبل'),
  phone('lost', 'دون اتصال، ولم تُفتح'),
  phone('wait', 'تُفتح'),
  phone('error', 'تعذّر الفتح'),
  phone('open', 'خط كبير', true),
];
const rx = (id: RxCase, name: string): Case => ({
  id: id === 'rx' ? 'rx' : `rx-${id}`,
  name,
  draw: () => <Rx id={id} />,
});
export const SCRIPTS: readonly Case[] = [
  rx('rx', 'قوالب الأسنان أولًا'),
  rx('warning', 'التنبيه قبل أخذ المضاد الحيوي'),
  rx('allergy', 'مريض يتحسس من البنسلين'),
  rx('child', 'المريض طفل'),
  rx('hidden', 'قبل المراجعة'),
  rx('other', 'طبيب من اختصاص آخر'),
];
export const LISTS: readonly Case[] = [
  { id: 'own-texts', name: 'العيادة: نصوص التعليمات', draw: () => <OwnTexts id="usual" /> },
  {
    id: 'own-texts-ready',
    name: 'العيادة: بعد فتح نصوص شفاء',
    draw: () => <OwnTexts id="ready" />,
  },
  { id: 'own-texts-edit', name: 'العيادة: كتابة نص', draw: () => <OwnTexts id="edit" /> },
  { id: 'admin-handouts', name: 'إدارة شفاء: التعليمات', draw: () => <AdminHandouts /> },
  {
    id: 'admin-handouts-review',
    name: 'إدارة شفاء: تسجيل مراجعة',
    draw: () => <AdminHandouts review />,
  },
  { id: 'admin-rx', name: 'إدارة شفاء: قوالب الأسنان', draw: () => <AdminRx /> },
  { id: 'admin-questions', name: 'إدارة شفاء: أسئلة السلامة', draw: () => <AdminQuestions /> },
];
