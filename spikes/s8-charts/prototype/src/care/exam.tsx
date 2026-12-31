// «فحص كامل»: five sections on one page, the last examination beside them, and what goes to the note.
import { Badge, Button, Callout, Checkbox, EmptyState, Icon } from '@shifa/ui';
import { useState } from 'react';
import { Ask, Box } from '../plans/ask.tsx';
import { Line } from '../plans/frame.tsx';
import { BackBar } from './asking.tsx';
import {
  type Exam,
  FACE,
  finished,
  LAST,
  LAST_DAY,
  noteLines,
  OPEN,
  PARTS,
  type PartId,
  progress,
  SOFT,
} from './exam-model.ts';
import { Bite, Joint, Wear } from './exam-parts.tsx';
import { PlaceRows, type PutExam } from './exam-places.tsx';
import { Waiting } from './exam-waiting.tsx';

export type ExamState = 'open' | 'signed' | 'offline' | 'read';

export function NoteDialog({
  lines,
  section = 'الفحص',
  onAdd,
  onClose,
}: {
  lines: readonly string[];
  /** Where in the note they go. */
  section?: string;
  onAdd: (n: number) => void;
  onClose: () => void;
}) {
  const [off, setOff] = useState<readonly string[]>([]);
  const n = lines.length - off.length;
  return (
    <Ask
      title="أضف إلى الملاحظة"
      text={`تُضاف أسطرًا إلى قسم «${section}» بعد ما كتبته، ويمكنك تعديلها هناك.`}
      wide
      ok={n === 0 ? 'أضف الأسطر' : `أضف الأسطر (${String(n)})`}
      off={n === 0}
      onOk={() => {
        onAdd(n);
      }}
      onClose={onClose}
    >
      <div role="group" aria-label="الأسطر">
        {lines.map((l) => (
          <Checkbox
            key={l}
            checked={!off.includes(l)}
            onCheckedChange={(on) => {
              setOff(on ? off.filter((x) => x !== l) : [...off, l]);
            }}
          >
            {l}
          </Checkbox>
        ))}
      </div>
    </Ask>
  );
}

function LastExam({ beside, onBeside }: { beside: boolean; onBeside: () => void }) {
  return (
    <Box title="الفحص السابق">
      <Line icon="clock">{`في ${LAST_DAY}، د. سمر العلي`}</Line>
      {noteLines(LAST).map((l) => (
        <p key={l} className="text-caption">
          {l}
        </p>
      ))}
      <Button size="sm" onClick={onBeside}>
        {beside ? 'أخفِه من جانب كل سطر' : 'أظهره بجانب كل سطر'}
      </Button>
      <Line icon="info">للمقارنة فقط. لا يُنسخ منه شيء إلى فحص اليوم.</Line>
    </Box>
  );
}

export function ExamPage({
  exam,
  onExam,
  onUndo,
  risks,
  older,
  state,
  milk = false,
  hasLast,
  waiting,
  besideFirst = false,
  noteFirst = false,
  only,
  onBack,
}: {
  exam: Exam;
  onExam: PutExam;
  onUndo: (() => void) | undefined;
  /** The dangers the questions found, as a line of the note. */
  risks: string | undefined;
  /** Another examination in this visit, of a day without the network: its own day, its own lines. */
  older?: { day: string; lines: readonly string[] } | undefined;
  state: ExamState;
  /** Milk teeth: no tooth wear, and no adult's limit for the opening. */
  milk?: boolean;
  hasLast: boolean;
  /** A finding of the last examination waits to be looked at again. */
  waiting: boolean;
  besideFirst?: boolean;
  noteFirst?: boolean;
  /** For a drawing of one section. */
  only?: readonly PartId[];
  onBack: () => void;
}) {
  const [beside, setBeside] = useState(besideFirst);
  const [note, setNote] = useState(noteFirst);
  const [added, setAdded] = useState(0);
  const readOnly = state === 'signed' || state === 'read';
  const put: PutExam = (next, typing) => {
    onExam(next, typing);
    setAdded(0);
  };
  const props = { exam, beside, readOnly, onExam: put };
  const lines = noteLines(exam, milk);
  const written = [
    ...lines,
    ...(older?.lines.map((l) => `فحص ${older.day}، سُجّل دون اتصال. ${l}`) ?? []),
  ];
  const { done, of } = finished(exam, milk);
  const open = waiting ? OPEN.place : undefined;
  const parts = PARTS.filter((p) => !only || only.includes(p.id));
  const show = (id: PartId) => parts.some((p) => p.id === id);
  if (readOnly && lines.length === 0)
    return (
      <>
        <h2 className="sr-only">فحص كامل</h2>
        <EmptyState
          icon="stethoscope"
          title="لا فحص كامل في هذه الزيارة"
          description="يكتبه طبيب الأسنان، ومن يأذن له صاحب العيادة من المساعدين."
          actions={<Button onClick={onBack}>رجوع إلى الزيارة</Button>}
        />
      </>
    );
  return (
    <>
      <div className="c-jump border-border-default bg-bg-app" role="group" aria-label="أقسام الفحص">
        {parts.map((p) => {
          const { done, of } = progress(exam, p.id);
          return (
            <Button
              key={p.id}
              size="sm"
              {...(done === of ? { startIcon: 'check' as const } : {})}
              onClick={() => {
                document.getElementById(`p-${p.id}`)?.scrollIntoView({ block: 'start' });
              }}
            >
              {p.id === 'wear' && milk ? p.short : `${p.short} ${String(done)}/${String(of)}`}
            </Button>
          );
        })}
      </div>
      {state === 'offline' ? (
        <Callout tone="warning" icon="wifi-slash" title="لا شبكة الآن، والفحص مستمر">
          ما تسجّله محفوظ مشفّرًا على هذا الجهاز، ويُرسل وحده حين تعود الشبكة.
        </Callout>
      ) : null}
      {state === 'signed' ? (
        <Callout title="وُقّعت الزيارة، فلا يتغير هذا الفحص">
          إن وجدت خطأ فاكتب ملحقًا، أو افحص من جديد في الزيارة القادمة. يبقى هذا للقراءة.
        </Callout>
      ) : null}
      {state === 'read' ? (
        <Callout title="تقرأ الفحص ولا تعدّله">
          يكتبه طبيب الأسنان، ومن يأذن له صاحب العيادة من المساعدين.
        </Callout>
      ) : null}
      {older ? (
        <Line icon="wifi-slash">
          {`في هذه الزيارة أيضًا فحص ${older.day}، سُجّل دون اتصال. لا يختلط بفحص اليوم، وتجد أسطره بيومها حين تضيف إلى الملاحظة.`}
        </Line>
      ) : null}
      {waiting ? <Waiting of={OPEN} exam={exam} readOnly={readOnly} onExam={put} /> : null}
      <div className={hasLast ? 'b2-plan' : 'c-one'} data-last>
        <div className="b2-stack">
          {show('face') ? (
            <PlaceRows part="face" name="الوجه والعنق" places={FACE} waiting={open} {...props} />
          ) : null}
          {show('soft') ? (
            <PlaceRows part="soft" name="الأنسجة الرخوة" places={SOFT} waiting={open} {...props} />
          ) : null}
          {show('bite') ? <Bite {...props} /> : null}
          {show('joint') ? <Joint {...props} adult={!milk} /> : null}
          {show('wear') ? <Wear {...props} milk={milk} /> : null}
        </div>
        {hasLast ? (
          <LastExam
            beside={beside}
            onBeside={() => {
              setBeside(!beside);
            }}
          />
        ) : null}
      </div>
      {readOnly ? (
        <BackBar onBack={onBack} />
      ) : (
        <section aria-label="إنهاء الفحص" className="v-bar border-border-default bg-bg-surface">
          <Button
            variant="primary"
            size="lg"
            disabled={written.length === 0 || added > 0}
            onClick={() => {
              setNote(true);
            }}
          >
            {added > 0 ? 'أُضيف إلى الملاحظة' : 'أضف إلى الملاحظة'}
          </Button>
          <Button size="lg" onClick={onBack}>
            رجوع إلى الزيارة
          </Button>
          <Button
            variant="ghost"
            size="lg"
            startIcon="restart"
            disabled={onUndo === undefined}
            onClick={() => {
              setAdded(0);
              onUndo?.();
            }}
          >
            تراجع
          </Button>
          <span className="text-caption text-text-muted">
            {done === of
              ? 'اكتملت الأقسام كلها.'
              : `اكتمل ${String(done)} من ${String(of)} أقسام. ما لم يُفحص يُكتب «لم يُفحص»، لا «سليم».`}
          </span>
          {state === 'offline' ? (
            <Badge tone="warning">ينتظر الإرسال</Badge>
          ) : (
            <Icon name="cloud-check" label="محفوظ" />
          )}
        </section>
      )}
      {note ? (
        <NoteDialog
          lines={risks ? [risks, ...written] : written}
          onAdd={(n) => {
            setAdded(n);
            setNote(false);
          }}
          onClose={() => {
            setNote(false);
          }}
        />
      ) : null}
    </>
  );
}
