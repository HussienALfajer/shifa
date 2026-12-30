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
  answered,
  askedOf,
  byRisk,
  type Care,
  confirmed,
  DOCTOR,
  type FileItem,
  HELPER,
  heldOf,
  leftOf,
  lineOf,
  SECTION,
  type Speaker,
  speakerKnown,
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

const KIN = [
  'الأب',
  'الأم',
  'الجد',
  'الجدة',
  'الزوج أو الزوجة',
  'الابن أو الابنة',
  'ولي بحكم قضائي',
];
function Who({
  child,
  she,
  speaker,
  onSpeaker,
}: {
  child: boolean;
  she: boolean;
  speaker: Speaker;
  onSpeaker: (s: Speaker) => void;
}) {
  return (
    <section id="who" className="c-group border-border-default bg-bg-surface" aria-label="من يجيب؟">
      {child ? (
        <>
          <h2>من يجيب؟</h2>
          <Line icon="users">العمر دون 18 سنة، فيجيب ولي الأمر.</Line>
        </>
      ) : (
        <RadioGroup
          label="من يجيب؟"
          value={speaker.self ? 'self' : 'other'}
          onValueChange={(v) => {
            onSpeaker({ ...speaker, self: v === 'self' });
          }}
          orientation="horizontal"
        >
          <Radio value="self">{she ? 'المريضة نفسها' : 'المريض نفسه'}</Radio>
          <Radio value="other">{she ? 'شخص آخر عنها' : 'شخص آخر عنه'}</Radio>
        </RadioGroup>
      )}
      {speaker.self ? null : (
        <div className="b2-pair">
          <Input
            label="اسم من يجيب"
            required
            value={speaker.name}
            onValueChange={(name) => {
              onSpeaker({ ...speaker, name });
            }}
          />
          <Select
            label="صلته بالمريض"
            required
            items={KIN.map((v) => ({ value: v, label: v }))}
            value={speaker.kin || null}
            onValueChange={(kin) => {
              onSpeaker({ ...speaker, kin: kin ?? '' });
            }}
          />
        </div>
      )}
    </section>
  );
}

export interface History {
  /** `typing` joins the letters of one word into one step. */
  onCare: (c: Care, typing?: string) => void;
  onUndo?: (() => void) | undefined;
}
/** For what is only read, or cannot be answered now: the way back. */
export function BackBar({ onBack }: { onBack: () => void }) {
  return (
    <section aria-label="رجوع" className="v-bar border-border-default bg-bg-surface">
      <Button size="lg" onClick={onBack}>
        رجوع إلى الزيارة
      </Button>
    </section>
  );
}

export function Questions({
  care,
  reach,
  doctor,
  back,
  straight,
  onCare,
  onUndo,
  onBack,
}: History & {
  care: Care;
  reach: Reach;
  /** The dentist asks; else the assistant. */
  doctor: boolean;
  /** Where «تم» leads. */
  back: string;
  /** «تغيّر شيء» was pressed already: no second question about the same thing. */
  straight: boolean;
  onBack: () => void;
}) {
  const [changing, setChanging] = useState(straight);
  const [end, setEnd] = useState<FileItem>();
  const [why, setWhy] = useState('');
  const by = doctor ? DOCTOR : HELPER;
  if (reach === 'hidden')
    return (
      <>
        <EmptyState
          icon="eye-slash"
          title="أسئلة السلامة غير متاحة بعد"
          description="تنتظر قائمة شفاء مراجعة طبيب أسنان. حتى ذلك الحين سجّل الحساسية والأمراض والأدوية في «التاريخ المرضي» كالمعتاد، وتظهر تنبيهاتها في كل مكان."
          actions={<Button>افتح التاريخ المرضي</Button>}
        />
        <BackBar onBack={onBack} />
      </>
    );
  if (reach === 'offline' || reach === 'read')
    return (
      <>
        {reach === 'offline' ? (
          <Callout tone="warning" icon="wifi-slash" title="تحتاج أسئلة السلامة اتصالًا">
            لأن كل إجابة تُكتب في التاريخ المرضي. ما تراه أدناه هو ما يعرفه هذا الجهاز منذ 09:10.
          </Callout>
        ) : null}
        <div className="c-one">
          <h2 className="sr-only">أسئلة السلامة</h2>
          <ReadAnswers care={care} />
        </div>
        <BackBar onBack={onBack} />
      </>
    );
  const at = askedOf(care);
  if (at === 'known' && !changing)
    return (
      <>
        <div className="c-one">
          <h2 className="sr-only">أسئلة السلامة</h2>
          <LastTime
            care={care}
            onSame={() => {
              onCare(confirmed(care, by), 'same');
              onBack();
            }}
            onChange={() => {
              setChanging(true);
            }}
            onAnswer={(id, a) => {
              onCare(answered(care, id, a, by));
            }}
          />
        </div>
        <BackBar onBack={onBack} />
      </>
    );
  const groups = groupsFor(care.she);
  const left = leftOf(care);
  const isLeft = new Set(left.map((q) => q.id));
  const total = questionsFor(care.she).length;
  const named = speakerKnown(care);
  const carried = Object.values(care.answers).filter((a) => a.day !== TODAY).length;
  const fromApp = care.file.filter((i) => i.source === 'app');
  const jump = (id: string, block: 'start' | 'center') => {
    document.getElementById(id)?.scrollIntoView({ block });
  };
  return (
    <>
      <div
        className="c-jump border-border-default bg-bg-app"
        role="group"
        aria-label="أقسام الأسئلة"
      >
        {groups.map((g) => {
          const n = g.questions.filter((q) => !isLeft.has(q.id)).length;
          return (
            <Button
              key={g.id}
              size="sm"
              {...(n === g.questions.length ? { startIcon: 'check' as const } : {})}
              onClick={() => {
                jump(`g-${g.id}`, 'start');
              }}
            >
              {`${g.short} ${String(n)}/${String(g.questions.length)}`}
            </Button>
          );
        })}
      </div>
      {at === 'old' || (at === 'part' && Object.keys(care.before).length > 0) ? (
        <Callout tone="warning" title="آخر إجابات من أكثر من سنة">
          تُسأل كلها من جديد. ترى بجانب كل سؤال ما أُجيب به ذلك اليوم.
        </Callout>
      ) : null}
      {doctor && fromApp.length > 0 ? (
        <Callout
          title={`ما ذكره المريض في التطبيق ولم يؤكده طبيب (${String(fromApp.length)})`}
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
              {fromApp.length === 1 ? 'أكّده' : 'أكّدها كلها'}
            </Button>
          }
        >
          {`${fromApp.map(lineOf).join('، ')}. يصبح مصدرها العيادة باسمك.`}
        </Callout>
      ) : null}
      <div className="b2-plan" data-last>
        <div className="b2-stack">
          <Who
            child={care.child}
            she={care.she}
            speaker={care.speaker}
            onSpeaker={(speaker) => {
              onCare({ ...care, speaker }, 'speaker');
            }}
          />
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
                    anew={g.female === true}
                    before={care.before[q.id]}
                    item={heldOf(care, q)}
                    doctor={doctor}
                    inr={care.inr}
                    onInr={(inr) => {
                      onCare({ ...care, inr });
                    }}
                    onAnswer={(a, typing) => {
                      onCare(answered(care, q.id, a, by), typing);
                    }}
                    onEnd={() => {
                      setEnd(heldOf(care, q));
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
        {left.length > 0 || !named ? (
          <>
            <Button
              variant="primary"
              size="lg"
              onClick={() => {
                if (left[0]) jump(`q-${left[0].id}`, 'center');
                else jump('who', 'center');
              }}
            >
              {left.length > 0 ? 'إلى أول سؤال باقٍ' : 'اكتب من يجيب'}
            </Button>
            <Button size="lg" onClick={onBack}>
              أكمل لاحقًا
            </Button>
          </>
        ) : (
          <Button
            variant="primary"
            size="lg"
            startIcon="check"
            onClick={() => {
              onCare(confirmed(care, by), 'same');
              onBack();
            }}
          >
            {carried > 0 ? `أكّد الإجابات كلها، ${back}` : `تم، ${back}`}
          </Button>
        )}
        <Button
          variant="ghost"
          size="lg"
          startIcon="restart"
          disabled={onUndo === undefined}
          onClick={onUndo}
        >
          تراجع
        </Button>
        <span className="text-caption text-text-muted">
          {left.length > 0
            ? `أُجيب ${String(total - left.length)} من ${String(total)}. كل إجابة تُحفظ لحظة ضغطها.`
            : carried > 0
              ? `من المرة السابقة: ${String(carried)} إجابة لم تُؤكَّد اليوم بعد.`
              : 'أُجيبت كلها اليوم.'}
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
            onCare({ ...care, file: care.file.filter((i) => i !== end) });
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
