// The drawings of B-03, in the three groups the owner approves one after another.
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
        { id: 'asks', name: 'الأسئلة', cases: QUESTIONS },
        { id: 'before', name: 'قبل العمل', cases: BEFORE },
        { id: 'exam', name: 'الفحص', cases: EXAM },
        { id: 'jaws', name: 'المفصل والتآكل', cases: JAWS },
        { id: 'file', name: 'الملف', cases: FILE },
      ]}
    />
  );
}
