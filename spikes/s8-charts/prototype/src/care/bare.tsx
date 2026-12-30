// What is there before anything is there, or when it cannot be shown.
import { Button, Callout, EmptyState } from '@shifa/ui';
import { Crumbs } from '../plans/frame.tsx';

export function Bare({ id }: { id: 'loading' | 'error' | 'denied' }) {
  return (
    <div className="v-visit">
      <Crumbs way={['دوري', 'مريض تجريبي', 'الزيارة', 'الفحص']} />
      {id === 'loading' ? (
        <div className="c-wait-boxes" role="status">
          <span className="sr-only">يُفتح الفحص</span>
          <i />
          <i />
          <i />
        </div>
      ) : id === 'error' ? (
        <Callout
          tone="danger"
          title="تعذّر فتح أسئلة السلامة والفحص"
          action={<Button size="sm">إعادة المحاولة</Button>}
        >
          ما سُجّل من قبل محفوظ ولم يتغير. بقية الزيارة تعمل، والتنبيهات في الأعلى كما هي.
        </Callout>
      ) : (
        <EmptyState
          icon="eye-slash"
          title="محتوى الفحص للطبيب والمساعدة"
          description="لا تشمل صلاحياتك قراءة الملاحظات السريرية. يغيّر ذلك صاحب العيادة من شاشة الفريق."
        />
      )}
    </div>
  );
}
