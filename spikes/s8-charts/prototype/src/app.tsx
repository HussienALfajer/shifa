import {
  DirectionProvider,
  RecordHeader,
  SegmentedControl,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  ThemeProvider,
} from '@shifa/ui';
import { useEffect, useState } from 'react';
import { CarePage } from './care/care-page.tsx';
import { type Chart, emptyChart } from './dental/model.ts';
import { ChartDefs } from './dental/tooth-view.tsx';
import { adultMouth, childMouth, lastExam, openExam, toddlerMouth } from './examples.ts';
import { MouthScreen } from './mouth/mouth-screen.tsx';
import type { Exam } from './perio/model.ts';
import type { Before } from './perio/use-entry.ts';
import { PlansPage } from './plans/plans-page.tsx';
import { kept } from './session/log.ts';
import { SessionPage } from './session/session-page.tsx';
import { boneFindings } from './skeleton/example.ts';
import type { Finding } from './skeleton/model.ts';
import { SkeletonScreen } from './skeleton/skeleton-screen.tsx';
import { VisitPage } from './visit/visit-page.tsx';

type Start = 'example' | 'empty' | 'child' | 'toddler';
interface Mouth {
  chart: Chart;
  past: readonly Chart[];
  exam: Exam;
  before: Exam;
  skipped: readonly number[];
}
const MOUTHS: Readonly<Record<Start, () => Chart>> = {
  example: adultMouth,
  empty: () => emptyChart('permanent'),
  child: childMouth,
  toddler: toddlerMouth,
};
function begin(start: Start): Mouth {
  const chart = MOUTHS[start]();
  const example = start === 'example';
  return {
    chart,
    past: [],
    exam: example ? openExam(chart) : {},
    before: example ? lastExam(chart) : {},
    skipped: [],
  };
}
const PATIENT = {
  example: { name: 'مريض تجريبي', age: '42 سنة' },
  empty: { name: 'مريض جديد تجريبي', age: '30 سنة' },
  child: { name: 'طفل تجريبي', age: '8 سنوات' },
  toddler: { name: 'طفل صغير تجريبي', age: '4 سنوات' },
} as const;

/** A session goes on after a reload; the address `#session` opens it directly. */
const inSession = () => location.hash === '#session' || kept() !== undefined;

/** The drawings of B-01: built with `vite build --mode visit`, or opened at `#visit`. */
const inVisit = () => import.meta.env.MODE === 'visit' || location.hash === '#visit';

/** The drawings of B-02: built with `vite build --mode plans`, or opened at `#case=…` there. */
const inPlans = import.meta.env.MODE === 'plans';

/** The drawings of B-03: built with `vite build --mode care`, a state at `#asks-old`. */
const inCare = import.meta.env.MODE === 'care';

export function App() {
  const [session, setSession] = useState(inSession);
  const [start, setStart] = useState<Start>('example');
  const [mouth, setMouth] = useState(() => begin('example'));
  const [examPast, setExamPast] = useState<readonly Before[]>([]);
  const [bones, setBones] = useState<readonly (readonly Finding[])[]>(() => [boneFindings()]);
  const [tab, setTab] = useState('mouth');
  const [size, setSize] = useState('full');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  useEffect(() => {
    document.documentElement.dataset['theme'] = theme;
  }, [theme]);

  if (inCare) {
    return (
      <DirectionProvider dir="rtl" lang="ar">
        <ThemeProvider theme={theme}>
          <CarePage theme={theme} onTheme={setTheme} />
        </ThemeProvider>
      </DirectionProvider>
    );
  }
  if (inPlans) {
    return (
      <DirectionProvider dir="rtl" lang="ar">
        <ThemeProvider theme={theme}>
          <PlansPage theme={theme} onTheme={setTheme} />
        </ThemeProvider>
      </DirectionProvider>
    );
  }
  if (inVisit()) {
    return (
      <DirectionProvider dir="rtl" lang="ar">
        <ThemeProvider theme={theme}>
          <ChartDefs />
          <VisitPage theme={theme} onTheme={setTheme} />
        </ThemeProvider>
      </DirectionProvider>
    );
  }
  if (session) {
    return (
      <DirectionProvider dir="rtl" lang="ar">
        <ThemeProvider theme="light">
          <SessionPage
            onLeave={() => {
              if (location.hash === '#session') location.hash = '';
              setSession(false);
            }}
          />
        </ThemeProvider>
      </DirectionProvider>
    );
  }
  return (
    <DirectionProvider dir="rtl" lang="ar">
      <ThemeProvider theme={theme}>
        <div className="min-h-dvh bg-bg-app text-text-default">
          <ChartDefs />
          <header
            aria-label="خيارات المعاينة"
            className="around flex flex-wrap items-center gap-3 border-b border-border-default bg-bg-surface-raised p-3 text-caption"
          >
            <button
              type="button"
              className="session-open"
              onClick={() => {
                setSession(true);
              }}
            >
              جلسة مع طبيب
            </button>
            <span className="text-text-muted">للمعاينة فقط:</span>
            <SegmentedControl
              aria-label="المثال"
              items={[
                { value: 'example', label: 'فم فيه حالات' },
                { value: 'empty', label: 'فم فارغ' },
                { value: 'child', label: 'أسنان مختلطة' },
                { value: 'toddler', label: 'أسنان لبنية' },
              ]}
              value={start}
              onValueChange={(v) => {
                setStart(v as Start);
                setMouth(begin(v as Start));
                setExamPast([]);
                setBones([v === 'example' ? boneFindings() : []]);
              }}
            />
            <SegmentedControl
              aria-label="عرض الشاشة"
              items={[
                { value: 'full', label: 'حاسوب' },
                { value: 'tablet', label: 'جهاز لوحي' },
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
                setTheme(v as 'light' | 'dark');
              }}
            />
          </header>
          <main
            className="mx-auto flex flex-col gap-2 p-4"
            style={{ maxWidth: size === 'tablet' ? 'var(--frame-tablet)' : 'var(--frame-laptop)' }}
          >
            <div className="around">
              <RecordHeader
                compact
                title={PATIENT[start].name}
                idLabel="ملف"
                idValue="0000"
                badges={[{ label: PATIENT[start].age }]}
              />
            </div>
            <Tabs value={tab} onValueChange={setTab}>
              <TabList className="around" aria-label="مخططات المريض">
                <Tab value="mouth">الأسنان واللثة</Tab>
                <Tab value="bones">الهيكل العظمي</Tab>
              </TabList>
              <TabPanel value="mouth" className="pt-2">
                {tab === 'mouth' ? (
                  <MouthScreen
                    key={start}
                    chart={mouth.chart}
                    canUndo={mouth.past.length > 0}
                    onChart={(chart) => {
                      setMouth({ ...mouth, chart, past: [...mouth.past, mouth.chart] });
                    }}
                    onUndo={() => {
                      const chart = mouth.past.at(-1);
                      if (chart) setMouth({ ...mouth, chart, past: mouth.past.slice(0, -1) });
                    }}
                    exam={mouth.exam}
                    before={mouth.before}
                    beforeDate={start === 'example' ? '12/06/2026' : undefined}
                    skipped={mouth.skipped}
                    examPast={examPast}
                    onExamPast={setExamPast}
                    onExam={(exam) => {
                      setMouth({ ...mouth, exam });
                    }}
                    onSkip={(n) => {
                      const { skipped } = mouth;
                      setMouth({
                        ...mouth,
                        skipped: skipped.includes(n)
                          ? skipped.filter((s) => s !== n)
                          : [...skipped, n],
                      });
                    }}
                  />
                ) : null}
              </TabPanel>
              <TabPanel value="bones" className="pt-2">
                {tab === 'bones' ? (
                  <SkeletonScreen
                    key={start}
                    findings={bones.at(-1) ?? []}
                    canUndo={bones.length > 1}
                    onChange={(next) => {
                      setBones([...bones, next]);
                    }}
                    onUndo={() => {
                      if (bones.length > 1) setBones(bones.slice(0, -1));
                    }}
                  />
                ) : null}
              </TabPanel>
            </Tabs>
          </main>
        </div>
      </ThemeProvider>
    </DirectionProvider>
  );
}
