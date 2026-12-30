// The drawings of B-03, in the three groups the owner approves one after another.
import { BEGUN, CANALS_OF, ENDS, NERVE, SURGERY } from '../canal/cases.tsx';
import { GIVING, LISTS, PHONES, SCRIPTS } from '../give/cases.tsx';
import { Preview } from '../plans/frame.tsx';
import { BEFORE, EXAM, FILE, JAWS, QUESTIONS } from './cases.tsx';

export function CarePage(props: {
  theme: 'light' | 'dark';
  onTheme: (t: 'light' | 'dark') => void;
}) {
  return (
    <Preview
      {...props}
      groups={[
        // What waits for the owner stands first; what was approved stays after it, to go back to.
        { id: 'give', name: 'الثالثة: التعليمات', cases: GIVING },
        { id: 'give-app', name: 'الثالثة: تطبيق المريض', cases: PHONES },
        { id: 'rx', name: 'الثالثة: الوصفة', cases: SCRIPTS },
        { id: 'lists', name: 'الثالثة: النصوص والقوائم', cases: LISTS },
        { id: 'nerve', name: 'الثانية: الاختبارات', cases: NERVE },
        { id: 'canals', name: 'الثانية: سحب العصب', cases: CANALS_OF },
        { id: 'ends', name: 'الثانية: إنهاؤه', cases: ENDS },
        { id: 'begun', name: 'الثانية: أين يظهر', cases: BEGUN },
        { id: 'surgery', name: 'الثانية: الجراحة', cases: SURGERY },
        { id: 'asks', name: 'الأولى: الأسئلة', cases: QUESTIONS },
        { id: 'before', name: 'الأولى: قبل العمل', cases: BEFORE },
        { id: 'exam', name: 'الأولى: الفحص', cases: EXAM },
        { id: 'jaws', name: 'الأولى: المفصل والتآكل', cases: JAWS },
        { id: 'file', name: 'الأولى: الملف', cases: FILE },
      ]}
    />
  );
}
