// The visit with the mouth in it, in every state it can be in.
import { Button, Callout, EmptyState, Tab, TabList, TabPanel, Tabs } from '@shifa/ui';
import { useEffect, useState } from 'react';
import { MouthScreen } from '../mouth/mouth-screen.tsx';
import { drawn, signsOf } from './drawn.ts';
import { ASSISTANT, DOCTOR } from './examples.ts';
import { Head, Mark, type Patient, patientName } from './head.tsx';
import { VisitStrip } from './legend.tsx';
import { type Mouth, withChart } from './mouth.ts';
import { VisitPanel } from './panel.tsx';
import { Compare, SignQuestion } from './questions.tsx';
import { useVisit } from './use-visit.ts';
import { WholeMouth } from './whole-mouth.tsx';

export interface Case {
  id: string;
  name: string;
  start: () => Mouth;
  patient?: Patient;
}
const NOTHING = {} as const;
const none = () => undefined;
const GOOD = 'text-status-success-fg';
const WARN = 'text-status-warning-fg';
const PLAIN = 'text-text-muted';

export function Visit({
  found,
  flat,
  compact,
}: {
  found: Case;
  flat: boolean;
  /** A phone: the alerts take one short line. */
  compact: boolean;
}) {
  const { id } = found;
  const [signed, setSigned] = useState(id === 'signed');
  const [signing, setSigning] = useState(false);
  const [clash, setClash] = useState(id === 'conflict');
  const [comparing, setComparing] = useState(false);
  const [online, setOnline] = useState(id !== 'offline');
  const [waits, setWaits] = useState(id === 'offline' ? 2 : 0);
  const [chosen, setChosen] = useState(false);
  const [tab, setTab] = useState('teeth');
  const [start] = useState(found.start);
  const assisting = id === 'assistant';
  const inFile = id.startsWith('chart') || id === 'denied';
  const readOnly = signed || inFile || ['other', 'lapsed'].includes(id);
  const visit = useVisit(start, {
    me: assisting ? ASSISTANT : DOCTOR,
    readOnly,
    flat,
    listLive: false,
    thins: found.patient ? undefined : 'وارفارين',
    onStep: () => {
      if (!online) setWaits((w) => w + 1);
    },
  });
  const { mouth } = visit;
  const patient = found.patient ?? 'adult';
  const name = patientName(patient);
  // Back on the network, what waited is sent by itself.
  useEffect(() => {
    if (!online || waits === 0) return undefined;
    const sent = setTimeout(() => {
      setWaits(0);
    }, 1200);
    return () => {
      clearTimeout(sent);
    };
  }, [online, waits]);

  const mark = signed ? (
    <Mark icon="check-circle" words="وُقّعت 28/12/2026، 11:05" tone={GOOD} />
  ) : readOnly ? (
    <Mark icon="eye" words="للقراءة فقط" tone={PLAIN} />
  ) : !online ? (
    <Mark
      icon="wifi-slash"
      words={`محفوظ على الجهاز، ينتظر الإرسال: ${String(waits)}`}
      tone={WARN}
    />
  ) : waits > 0 ? (
    <Mark icon="clock" words={`يُرسل ما انتظر: ${String(waits)}`} tone={PLAIN} />
  ) : clash ? (
    <Mark icon="warning" words="السن 47 ينتظر اختيارك" tone={WARN} />
  ) : (
    <Mark icon="cloud-check" words={visit.canUndo ? 'محفوظ' : 'مفتوحة منذ 10:20'} tone={GOOD} />
  );
  const body =
    id === 'loading' ? (
      <div className="v-loading" role="status">
        <span className="sr-only">يُفتح مخطط الأسنان</span>
        <i />
        <i />
      </div>
    ) : id === 'error' ? (
      <Callout
        tone="danger"
        title="تعذّر فتح مخطط الأسنان"
        action={<Button size="sm">إعادة المحاولة</Button>}
      >
        ما سُجّل من قبل محفوظ ولم يتغير. بقية الزيارة تعمل، ويمكنك الكتابة في الملاحظة.
      </Callout>
    ) : id === 'denied' ? (
      <EmptyState
        icon="eye"
        title="لا يحق لك رؤية مخطط الأسنان"
        description="يراه من يحق له قراءة الملاحظات الطبية. يغيّر ذلك صاحب العيادة من شاشة الفريق."
      />
    ) : (
      <MouthScreen
        chart={mouth.chart}
        canUndo={visit.canUndo}
        onChart={(chart) => {
          visit.save(withChart(mouth, chart, visit.fact()));
        }}
        onUndo={visit.undo}
        exam={NOTHING}
        before={NOTHING}
        beforeDate={undefined}
        skipped={[]}
        examPast={[]}
        onExamPast={none}
        onExam={none}
        onSkip={none}
        onUnsaved={setChosen}
        visit={{
          panel: (parts) => <VisitPanel parts={parts} visit={visit} />,
          strip: (shown, onShown, { teeth, phone }) => (
            <>
              <VisitStrip mouth={mouth} shown={shown} onShown={onShown} />
              {phone ? <WholeMouth visit={visit} teeth={teeth} /> : null}
            </>
          ),
          paint: (chart) => drawn({ ...mouth, chart }),
          signs: signsOf(mouth),
          many: visit.many,
          onMany: visit.toggleMany,
          flat,
          readOnly,
        }}
      />
    );

  return (
    <div className="v-visit">
      <nav className="v-crumbs text-caption text-text-muted" aria-label="المسار">
        {inFile ? 'المرضى' : 'دوري'} <span aria-hidden="true">‹</span> {name}
        {inFile ? null : (
          <>
            {' '}
            <span aria-hidden="true">‹</span> الزيارة
          </>
        )}
      </nav>
      <Head
        patient={patient}
        inFile={inFile}
        signed={signed}
        slim={tab === 'teeth'}
        compact={compact}
      />
      {!online ? (
        <Callout
          tone="warning"
          icon="wifi-slash"
          title="لا شبكة الآن، والتسجيل مستمر"
          action={
            <Button
              size="sm"
              onClick={() => {
                setOnline(true);
              }}
            >
              جرّب: عادت الشبكة
            </Button>
          }
        >
          ما تسجّله محفوظ مشفّرًا على هذا الجهاز ويُرسل وحده حين تعود الشبكة. التوقيع ينتظرها.
        </Callout>
      ) : null}
      {clash ? (
        <Callout
          tone="warning"
          title="سجّلت هبة على السن 47 في الوقت نفسه"
          action={
            <Button
              size="sm"
              onClick={() => {
                setComparing(true);
              }}
            >
              قارن واختر
            </Button>
          }
        >
          لم يضع شيء. ما سجّلتماه على بقية الأسنان محفوظ كله.
        </Callout>
      ) : null}
      {id === 'lapsed' ? (
        <Callout title="مخطط الأسنان غير مفعّل في عيادتك الآن">
          ما سُجّل من قبل باقٍ للقراءة. لتسجيل جديد يفعّله صاحب العيادة مع شفاء.
        </Callout>
      ) : null}
      {id === 'other' ? (
        <Callout title="تقرأ مخطط الأسنان ولا تعدّله">
          يسجّل عليه طبيب الأسنان وحده، ومن يأذن له صاحب العيادة من المساعدين.
        </Callout>
      ) : null}
      <Tabs value={tab} onValueChange={setTab}>
        <div className="v-tabs">
          <TabList aria-label={inFile ? 'أقسام الملف' : 'أقسام الزيارة'}>
            <Tab value="note">{inFile ? 'الملف الطبي' : 'الملاحظة'}</Tab>
            <Tab value="teeth">الأسنان</Tab>
          </TabList>
          {inFile ? null : mark}
        </div>
        <TabPanel value="note" className="pt-0">
          <Callout title="هذه الشاشة موجودة اليوم ولا تتغير">
            {inFile
              ? 'هنا ملخص الملف والزيارات السابقة كما هي في النظام الآن.'
              : 'هنا الشكوى والفحص والتشخيص والوصفة والخدمات كما هي في النظام الآن.'}
          </Callout>
        </TabPanel>
      </Tabs>
      {/* It stays while the note is read: the chosen tooth and the words begun are not lost. */}
      <div hidden={tab !== 'teeth'}>{body}</div>
      {inFile ? null : (
        <section
          aria-label="إنهاء الزيارة"
          className="v-bar border-border-default bg-bg-surface text-caption text-text-muted"
        >
          {readOnly || assisting ? null : (
            <Button
              variant="primary"
              size="lg"
              startIcon="check"
              disabled={!online || waits > 0 || clash}
              onClick={() => {
                setSigning(true);
              }}
            >
              توقيع
            </Button>
          )}
          <span>
            {signed
              ? 'وُقّعت الزيارة، فلا يتغير ما سُجّل فيها. ما يستجد يُسجَّل في الزيارة القادمة.'
              : readOnly
                ? `زيارة ${DOCTOR}`
                : assisting
                  ? `ما تسجّلينه يحمل اسمك، وتؤكده ${DOCTOR} حين توقّع الزيارة.`
                  : !online || waits > 0
                    ? 'التوقيع ينتظر وصول ما سجّلته.'
                    : clash
                      ? 'اختر أولًا ما يبقى على السن 47.'
                      : 'راجع ما سجّلته ثم وقّع. بعد التوقيع لا يُعدَّل.'}
          </span>
        </section>
      )}
      {signing ? (
        <SignQuestion
          name={name}
          from={start}
          mouth={mouth}
          drafts={visit.drafts}
          waits={chosen}
          onClose={() => {
            setSigning(false);
          }}
          onSign={() => {
            setSigned(true);
            setSigning(false);
          }}
        />
      ) : null}
      {comparing ? (
        <Compare
          mouth={mouth}
          onClose={() => {
            setComparing(false);
          }}
          onKeep={(next) => {
            visit.save(next);
            setClash(false);
            setComparing(false);
          }}
        />
      ) : null}
    </div>
  );
}
