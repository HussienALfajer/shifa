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
import { useEffect, useRef, useState } from 'react';
import { DentalScreen } from './dental/dental-screen.tsx';
import { type Chart, emptyChart } from './dental/model.ts';
import { ChartDefs } from './dental/tooth-view.tsx';
import { adultMouth, childMouth, halfExam, lastExam, toddlerMouth } from './examples.ts';
import type { Exam } from './perio/model.ts';
import { PerioScreen } from './perio/perio-screen.tsx';
import type { Before } from './perio/use-entry.ts';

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
    exam: example ? halfExam(chart) : {},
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
/** From here on a whole arch fits with fingers' width to spare. */
const WIDE_FROM = 1000;

export function App() {
  const [start, setStart] = useState<Start>('example');
  const [mouth, setMouth] = useState(() => begin('example'));
  const [examPast, setExamPast] = useState<readonly Before[]>([]);
  const [tab, setTab] = useState('dental');
  const [size, setSize] = useState('full');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [width, setWidth] = useState(WIDE_FROM);
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = frame.current;
    if (!box) return undefined;
    const watch = new ResizeObserver(() => {
      setWidth(box.clientWidth);
    });
    watch.observe(box);
    return () => {
      watch.disconnect();
    };
  }, []);
  const touch = size === 'tablet' || matchMedia('(pointer: coarse)').matches;
  useEffect(() => {
    document.documentElement.dataset['theme'] = theme;
  }, [theme]);

  return (
    <DirectionProvider dir="rtl" lang="ar">
      <ThemeProvider theme={theme}>
        <div className="min-h-dvh bg-bg-app text-text-default">
          <ChartDefs />
          <header
            aria-label="خيارات المعاينة"
            className="flex flex-wrap items-center gap-3 border-b border-border-default bg-bg-surface-raised p-3 text-caption"
          >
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
            ref={frame}
            className="@container mx-auto flex flex-col gap-4 p-4"
            style={{ maxWidth: size === 'tablet' ? 'var(--frame-tablet)' : 'var(--frame-laptop)' }}
          >
            <RecordHeader
              compact
              title={PATIENT[start].name}
              idLabel="ملف"
              idValue="0000"
              badges={[{ label: PATIENT[start].age }]}
            />
            <Tabs value={tab} onValueChange={setTab}>
              <TabList aria-label="مخططات الأسنان">
                <Tab value="dental">مخطط الأسنان</Tab>
                <Tab value="perio">فحص اللثة</Tab>
              </TabList>
              <TabPanel value="dental" className="pt-4">
                {tab === 'dental' ? (
                  <DentalScreen
                    key={start}
                    chart={mouth.chart}
                    canUndo={mouth.past.length > 0}
                    onChange={(chart) => {
                      setMouth({ ...mouth, chart, past: [...mouth.past, mouth.chart] });
                    }}
                    onUndo={() => {
                      const chart = mouth.past.at(-1);
                      if (chart) setMouth({ ...mouth, chart, past: mouth.past.slice(0, -1) });
                    }}
                  />
                ) : null}
              </TabPanel>
              <TabPanel value="perio" className="pt-4">
                {tab === 'perio' ? (
                  <PerioScreen
                    key={`${start} ${size}`}
                    chart={mouth.chart}
                    exam={mouth.exam}
                    before={mouth.before}
                    beforeDate={start === 'example' ? '12/06/2026' : undefined}
                    skipped={mouth.skipped}
                    wide={width >= WIDE_FROM && !touch}
                    touch={touch}
                    past={examPast}
                    onPast={setExamPast}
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
            </Tabs>
          </main>
        </div>
      </ThemeProvider>
    </DirectionProvider>
  );
}
