// «أسئلة السلامة»: asked for the first time, gone on with, confirmed in one press, or only read.
import {
  Button,
  Callout,
  EmptyState,
  Icon,
  Input,
  Radio,
  RadioGroup,
  Select,
  Textarea,
} from '@shifa/ui';
import { useState } from 'react';
import { Ask, Box } from '../plans/ask.tsx';
import { Line } from '../plans/frame.tsx';
import { chipOf, type Reach } from './chips.tsx';
import {
  type Answer,
  answered,
  byRisk,
  type Care,
  DOCTOR,
  type FileItem,
  HELPER,
  leftOf,
  lineOf,
  SECTION,
  TODAY,
} from './model.ts';
import { groupsFor, questionsFor } from './questions.ts';
import { Row } from './row.tsx';
import { LastTime, ReadAnswers } from './said.tsx';

/** What the answers write, as it will stand in the file. */
function Written({ file }: { file: readonly FileItem[] }) {
  const sorted = byRisk(file);
  return (
    <Box title="ما في الملف الآن">
      {sorted.length === 0 ? (
        <p className="text-caption text-text-muted">
          لا شيء بعد. كل «نعم» تُكتب هنا وفي التاريخ المرضي في اللحظة نفسها.
        </p>
      ) : (
        <ul className="b2-rows">
          {sorted.map((i) => (
            <li key={i.id} className="b2-row">
              <div className="b2-what">
                <b>{i.name}</b>
                <span className="text-caption text-text-muted">
                  {[SECTION[i.section], i.past ? `سابقًا، ${i.detail ?? ''}` : i.detail]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
                {i.risk ? <span>{chipOf(i)}</span> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Box>
  );
}

const KIN = ['الأب', 'الأم', 'الجد', 'الجدة', 'ولي بحكم قضائي'].map((v) => ({
  value: v,
  label: v,
}));
function Who({ child }: { child: boolean }) {
  const [who, setWho] = useState(child ? 'guardian' : 'self');
  const [name, setName] = useState('');
  const [kin, setKin] = useState<string | null>(null);
  return (
    <section className="c-group border-border-default bg-bg-surface" aria-label="من يجيب؟">
      {child ? (
        <Line icon="users">المريض دون 18 سنة، فيجيب عنه ولي أمره.</Line>
      ) : (
        <RadioGroup label="من يجيب؟" value={who} onValueChange={setWho} orientation="horizontal">
          <Radio value="self">المريض نفسه</Radio>
          <Radio value="guardian">شخص آخر عنه</Radio>
        </RadioGroup>
      )}
      {who === 'guardian' ? (
        <div className="b2-pair">
          <Input label="اسم من يجيب" required value={name} onValueChange={setName} />
          <Select label="صلته بالمريض" required items={KIN} value={kin} onValueChange={setKin} />
        </div>
      ) : null}
    </section>
  );
}

export function Questions({
  care,
  reach,
  doctor,
  back,
  onCare,
  onBack,
}: {
  care: Care;
  reach: Reach;
  /** The dentist asks; else the assistant. */
  doctor: boolean;
  /** Where «تم» leads. */
  back: string;
  onCare: (c: Care) => void;
  onBack: () => void;
}) {
  const [changing, setChanging] = useState(false);
  const [end, setEnd] = useState<FileItem>();
  const [why, setWhy] = useState('');
  const by = doctor ? DOCTOR : HELPER;
  const set = (id: string, a: Answer | undefined) => {
    onCare(answered(care, id, a, by));
  };
  if (reach === 'hidden')
    return (
      <EmptyState
        icon="eye-slash"
        title="أسئلة السلامة غير متاحة بعد"
        description="تنتظر قائمة شفاء مراجعة طبيب أسنان. حتى ذلك الحين سجّل الحساسية والأمراض والأدوية في «التاريخ المرضي» كالمعتاد، وتظهر تنبيهاتها في كل مكان."
        actions={<Button>افتح التاريخ المرضي</Button>}
      />
    );
  if (reach === 'offline')
    return (
      <div className="c-one">
        <Callout tone="warning" icon="wifi-slash" title="تحتاج أسئلة السلامة اتصالًا">
          لأن كل إجابة تُكتب في التاريخ المرضي. ما تراه أدناه هو ما يعرفه هذا الجهاز منذ 09:10.
        </Callout>
        <ReadAnswers care={care} />
      </div>
    );
  if (reach === 'read') return <ReadAnswers care={care} />;
  const same = () => {
    onCare({ ...care, asked: 'today', last: { day: TODAY, by, who: care.last?.who ?? 'المريض' } });
  };
  if (care.asked === 'known' && !changing)
    return (
      <LastTime
        care={care}
        onSame={same}
        onChange={() => {
          setChanging(true);
        }}
        onPregnancy={(a) => {
          onCare({
            ...answered(care, 'pregnant', a, by),
            asked: 'known',
            pregnancyToday: a !== undefined,
          });
        }}
      />
    );
  const groups = groupsFor(care.she);
  const left = leftOf(care);
  const total = questionsFor(care.she).length;
  const fromApp = care.file.filter((i) => i.source === 'app');
  const jump = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ block: 'center' });
  };
  return (
    <>
      <div
        className="c-jump border-border-default bg-bg-app"
        role="group"
        aria-label="أقسام الأسئلة"
      >
        {groups.map((g) => {
          const n = g.questions.filter((q) => care.answers[q.id]).length;
          return (
            <Button
              key={g.id}
              size="sm"
              {...(n === g.questions.length ? { startIcon: 'check' as const } : {})}
              onClick={() => {
                document.getElementById(`g-${g.id}`)?.scrollIntoView({ block: 'start' });
              }}
            >
              {`${g.short} ${String(n)}/${String(g.questions.length)}`}
            </Button>
          );
        })}
      </div>
      {care.asked === 'old' ? (
        <Callout tone="warning" title={`آخر إجابات من ${care.last?.day ?? ''}، قبل أكثر من سنة`}>
          تُسأل كلها من جديد. ترى بجانب كل سؤال ما أُجيب به ذلك اليوم.
        </Callout>
      ) : null}
      {doctor && fromApp.length > 0 ? (
        <Callout
          title={`ذكر المريض في التطبيق ${fromApp.length === 1 ? 'أمرًا' : 'أمورًا'} لم يؤكده طبيب`}
          action={
            <Button
              size="sm"
              onClick={() => {
                onCare({
                  ...care,
                  file: care.file.map((i) =>
                    i.source === 'app' ? { ...i, source: 'clinic', by: DOCTOR, day: TODAY } : i,
                  ),
                });
              }}
            >
              {fromApp.length === 1 ? 'أكّده' : `أكّدها كلها (${String(fromApp.length)})`}
            </Button>
          }
        >
          {`${fromApp.map(lineOf).join('، ')}. يصبح مصدرها العيادة باسمك.`}
        </Callout>
      ) : null}
      <div className="b2-plan" data-last>
        <div className="b2-stack">
          <Who child={care.child} />
          {groups.map((g) => (
            <section
              key={g.id}
              id={`g-${g.id}`}
              className="c-group border-border-default bg-bg-surface"
              aria-label={g.title(care.she)}
            >
              <h2>{g.title(care.she)}</h2>
              {g.help ? <p className="text-caption text-text-muted">{g.help}</p> : null}
              <ul className="c-rows">
                {g.questions.map((q) => (
                  <Row
                    key={q.id}
                    q={q}
                    a={care.answers[q.id]}
                    before={care.before[q.id]}
                    item={care.file.find((i) => i.id === q.id)}
                    doctor={doctor}
                    onAnswer={(a) => {
                      set(q.id, a);
                    }}
                    onEnd={() => {
                      setEnd(care.file.find((i) => i.id === q.id));
                    }}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
        <Written file={care.file} />
      </div>
      <section aria-label="إنهاء الأسئلة" className="v-bar border-border-default bg-bg-surface">
        {left.length > 0 ? (
          <Button
            variant="primary"
            size="lg"
            onClick={() => {
              jump(`q-${left[0]?.id ?? ''}`);
            }}
          >
            إلى أول سؤال باقٍ
          </Button>
        ) : (
          <Button
            variant="primary"
            size="lg"
            startIcon="check"
            onClick={() => {
              same();
              onBack();
            }}
          >
            {`تم، ${back}`}
          </Button>
        )}
        {left.length > 0 ? (
          <Button size="lg" onClick={onBack}>
            أكمل لاحقًا
          </Button>
        ) : null}
        <span className="text-caption text-text-muted">
          {left.length > 0
            ? `أُجيب ${String(total - left.length)} من ${String(total)}. كل إجابة محفوظة لحظة ضغطها.`
            : `أُجيبت كلها، ${String(total)}. محفوظة بتاريخ اليوم.`}
        </span>
        <Icon name="cloud-check" label="محفوظ" />
      </section>
      {end ? (
        <Ask
          title={`لم يعد قائمًا: ${end.name}`}
          text="يخرج من التنبيهات، ويبقى في التاريخ المرضي بسببه وباسمك."
          ok="أنهِه"
          off={why.trim().length < 3}
          onOk={() => {
            onCare({ ...care, file: care.file.filter((i) => i.id !== end.id) });
            setEnd(undefined);
            setWhy('');
          }}
          onClose={() => {
            setEnd(undefined);
          }}
        >
          <Textarea label="السبب" required maxLength={200} value={why} onValueChange={setWhy} />
        </Ask>
      ) : null}
    </>
  );
}
