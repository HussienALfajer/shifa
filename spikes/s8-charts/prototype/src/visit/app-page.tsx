// The patient's app: «ملفي الطبي» with the mouth in it, and «مخطط أسناني» in every state. The bar on
// top belongs to the drawing. The app itself is Flutter; this is how it looks and behaves.
import { Button, Icon, type IconName, SegmentedControl, Select } from '@shifa/ui';
import { useState } from 'react';
import { DOCTOR, emptyMouth, mixedMouth, primaryMouth, recordsMouth } from './examples.ts';
import type { Mouth } from './mouth.ts';
import { doneHere, mouthOn } from './past.ts';
import { PatientMouth } from './patient-mouth.tsx';
import type { Listener } from './tell.ts';

type State =
  | 'open'
  | 'newer'
  | 'withdrawn'
  | 'loading'
  | 'offline'
  | 'offline-new'
  | 'error'
  | 'old-app';
interface AppCase {
  id: string;
  name: string;
  state: State;
  mouth: () => Mouth;
  to: Listener;
  who: string;
}
const adult = { mouth: recordsMouth, to: 'self', who: 'أنا' } as const;
const CASES: readonly AppCase[] = [
  { id: 'app-adult', name: 'مريض بالغ', state: 'open', ...adult },
  {
    id: 'app-child',
    name: 'أم ترى فم ابنتها',
    state: 'open',
    mouth: mixedMouth,
    to: 'daughter',
    who: 'سلمى',
  },
  {
    id: 'app-toddler',
    name: 'أب يرى فم ابنه الصغير',
    state: 'open',
    mouth: primaryMouth,
    to: 'son',
    who: 'كريم',
  },
  {
    id: 'app-no-plan',
    name: 'لا علاج مخطط له',
    state: 'open',
    mouth: () => ({ ...doneHere(recordsMouth()), wide: [] }),
    to: 'self',
    who: 'أنا',
  },
  {
    id: 'app-nothing',
    name: 'فم بلا سجلات',
    state: 'open',
    mouth: emptyMouth,
    to: 'self',
    who: 'أنا',
  },
  { id: 'app-newer', name: 'وصلت نسخة أحدث', state: 'newer', ...adult },
  { id: 'app-withdrawn', name: 'سحب الطبيب المخطط', state: 'withdrawn', ...adult },
  { id: 'app-loading', name: 'يُفتح المخطط', state: 'loading', ...adult },
  { id: 'app-offline', name: 'لا اتصال، والمخطط محفوظ', state: 'offline', ...adult },
  { id: 'app-offline-new', name: 'لا اتصال، ولم يُفتح من قبل', state: 'offline-new', ...adult },
  { id: 'app-error', name: 'تعذّر الفتح', state: 'error', ...adult },
  { id: 'app-old', name: 'تطبيق قديم لا يعرف المخطط', state: 'old-app', ...adult },
];
const FILTERS = ['الكل', 'الأسنان', 'وصفات', 'تقارير', 'ملخصات', 'صور'];
const TABS: readonly [string, IconName][] = [
  ['الرئيسية', 'house'],
  ['مواعيدي', 'calendar'],
  ['بحث', 'magnifying-glass'],
  ['ملفي', 'file-text'],
  ['حسابي', 'user'],
];

function Message({
  icon,
  title,
  text,
  go,
}: {
  icon: IconName;
  title: string;
  text: string;
  go?: string;
}) {
  return (
    <div className="pa-message">
      <Icon name={icon} />
      <h3>{title}</h3>
      <p>{text}</p>
      {go ? <button type="button">{go}</button> : null}
    </div>
  );
}

function File({ found, onOpen }: { found: AppCase; onOpen: () => void }) {
  const fresh = found.state === 'newer' || found.state === 'open';
  return (
    <>
      <header className="pa-top">
        <h1>ملفي الطبي</h1>
      </header>
      <div className="pa-chips">
        {['الكل', 'أنا', 'سلمى', 'كريم'].map((p) => (
          <span key={p} data-on={p === found.who}>
            {p}
          </span>
        ))}
      </div>
      <div className="pa-chips">
        {FILTERS.map((p, i) => (
          <span key={p} data-on={i === 0}>
            {p}
          </span>
        ))}
      </div>
      <h3>الاثنين 28/12/2026</h3>
      <div className="pa-rows">
        {found.state === 'withdrawn' ? null : (
          <button type="button" onClick={onOpen}>
            <Icon name="tooth" />
            <span>
              <b>مخطط أسناني</b>
              <small>{DOCTOR}</small>
              <small>مجمع النجار الطبي</small>
            </span>
            {found.state === 'offline-new' ? (
              <em>يحتاج اتصالًا</em>
            ) : fresh ? (
              <em data-new>جديد</em>
            ) : null}
          </button>
        )}
        <button type="button">
          <Icon name="stethoscope" />
          <span>
            <b>ملخص الزيارة</b>
            <small>{DOCTOR}</small>
            <small>مجمع النجار الطبي</small>
          </span>
        </button>
      </div>
      <p className="pa-quiet">أوراق كل العيادات في قائمة واحدة، الأحدث أولًا.</p>
    </>
  );
}

function Detail({ found, onBack }: { found: AppCase; onBack: () => void }) {
  const [seen, setSeen] = useState(false);
  const [mouth] = useState(found.mouth);
  const { state } = found;
  const title = found.to === 'self' ? 'مخطط أسناني' : `مخطط أسنان ${found.who}`;
  const newer = state === 'newer' && !seen;
  const body =
    state === 'loading' ? (
      <div className="pa-wait" role="status">
        <span className="sr-only">يُفتح مخطط الأسنان</span>
        <i />
        <i />
        <i />
      </div>
    ) : state === 'withdrawn' ? (
      <Message
        icon="eye"
        title="لم يعد هذا المخطط متاحًا"
        text="سحبته العيادة. إن أردت أن تعرف السبب فاسأل طبيبك."
      />
    ) : state === 'error' ? (
      <Message
        icon="warning"
        title="تعذّر فتح المخطط"
        text="لم يصل الرد من الخادم. ملفك محفوظ."
        go="أعد المحاولة"
      />
    ) : state === 'offline-new' ? (
      <Message
        icon="wifi-slash"
        title="يحتاج اتصالًا"
        text="لم تفتح هذا المخطط من قبل على هذا الهاتف. افتحه مرة مع اتصال، فيبقى محفوظًا عندك."
      />
    ) : state === 'old-app' ? (
      <Message
        icon="download"
        title="حدّث التطبيق لترى المخطط"
        text="نسخة التطبيق على هاتفك أقدم من أن تعرض مخطط الأسنان. بقية ملفك تعمل كالمعتاد."
        go="حدّث التطبيق"
      />
    ) : (
      <>
        {state === 'offline' ? (
          <p className="pa-band">لا اتصال. ترى ما حُفظ على هاتفك اليوم 09:12.</p>
        ) : null}
        {newer ? (
          <div className="pa-band">
            <p>أرسل طبيبك نسخة أحدث من هذا المخطط.</p>
            <button
              type="button"
              onClick={() => {
                setSeen(true);
              }}
            >
              اعرض الأحدث
            </button>
          </div>
        ) : null}
        <p className="pa-quiet">
          {`كما سجّله الطبيب يوم ${newer ? '12/06/2025' : '28/12/2026'} · ${DOCTOR} · مجمع النجار الطبي`}
        </p>
        <PatientMouth mouth={newer ? mouthOn(mouth, '12/06/2025') : mouth} to={found.to} />
        <p className="pa-quiet">
          هذا ما سُجّل حتى ذلك اليوم. إن كان عندك سؤال فاسأل طبيبك في موعدك القادم.
        </p>
      </>
    );
  return (
    <>
      <header className="pa-top">
        <button type="button" aria-label="رجوع" onClick={onBack}>
          <Icon name="caret-back" />
        </button>
        <h1>{title}</h1>
      </header>
      {body}
    </>
  );
}

export function AppPage({
  first,
  theme,
  onTheme,
  onClinic,
}: {
  first: string | null;
  theme: 'light' | 'dark';
  onTheme: (t: 'light' | 'dark') => void;
  onClinic: () => void;
}) {
  const [id, setId] = useState(first ?? 'app-adult');
  const [size, setSize] = useState('usual');
  const [listed, setListed] = useState(false);
  const found = CASES.find((c) => c.id === id) ?? CASES[0];
  if (!found) return null;
  return (
    <div className="v-demo bg-bg-app text-text-default">
      <header className="v-demo-bar" aria-label="للمعاينة فقط">
        <Button onClick={onClinic}>شاشات العيادة</Button>
        <div className="v-demo-case">
          <Select
            label="للمعاينة فقط: تطبيق المريض، اختر الحالة"
            items={CASES.map((c) => ({ value: c.id, label: c.name }))}
            value={id}
            onValueChange={(v) => {
              setId(v ?? 'app-adult');
              setListed(false);
            }}
          />
        </div>
        <SegmentedControl
          aria-label="الهاتف والخط"
          items={[
            { value: 'usual', label: 'هاتف عادي' },
            { value: 'small', label: 'هاتف صغير' },
            { value: 'big', label: 'خط كبير' },
          ]}
          value={size}
          onValueChange={setSize}
        />
        <SegmentedControl
          aria-label="المظهر"
          items={[
            { value: 'light', label: 'فاتح' },
            { value: 'dark', label: 'داكن' },
          ]}
          value={theme}
          onValueChange={(v) => {
            onTheme(v as 'light' | 'dark');
          }}
        />
      </header>
      <div className="pa pa-frame" data-size={size}>
        <main key={`${id}${String(listed)}`}>
          {listed ? (
            <File
              found={found}
              onOpen={() => {
                setListed(false);
              }}
            />
          ) : (
            <Detail
              found={found}
              onBack={() => {
                setListed(true);
              }}
            />
          )}
        </main>
        <nav aria-label="أقسام التطبيق">
          {TABS.map(([name, icon]) => (
            <span key={name} data-on={name === 'ملفي'}>
              <Icon name={icon} />
              {name}
            </span>
          ))}
        </nav>
      </div>
    </div>
  );
}
