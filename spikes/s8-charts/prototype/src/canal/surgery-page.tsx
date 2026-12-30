// The surgery note: what happened to each tooth, then what is said once for the whole operation. It
// never takes a tooth out by itself: «تم اليوم» does.
import { Badge, Button, Callout, Icon, Menu, MenuContent, MenuItem, MenuTrigger } from '@shifa/ui';
import { useState } from 'react';
import { BackBar } from '../care/asking.tsx';
import { NoteDialog } from '../care/exam.tsx';
import type { Steps } from '../care/steps.ts';
import { Box, Pairs } from '../plans/ask.tsx';
import { Line } from '../plans/frame.tsx';
import { Why } from './asks.tsx';
import { ToGive } from './later.tsx';
import {
  differs,
  doneToday,
  going,
  mustOff,
  noKind,
  type Surgery,
  staying,
  surgeryLines,
  surgeryPairs,
  teethWords,
  title,
  undone,
  unsaidRoot,
  type Way,
} from './surgery-model.ts';
import { Operation, ToothBox } from './surgery-parts.tsx';

function Written({ s }: { s: Surgery }) {
  return (
    <Box title="ما كُتب عن العملية">
      <Pairs rows={surgeryPairs(s)} />
    </Box>
  );
}

export function SurgeryPage({
  steps,
  charged,
  reads,
  offline = false,
  noted,
  onNoted,
  onMistake,
  onBack,
}: {
  steps: Steps<Surgery>;
  /** The kind of extraction the plan holds. */
  charged: Way;
  reads?: 'signed' | undefined;
  offline?: boolean;
  noted: string | undefined;
  onNoted: (words: string) => void;
  /** Begun by mistake: the note is closed, with a reason. */
  onMistake: (why: string) => void;
  onBack: () => void;
}) {
  const s = steps.now;
  const [note, setNote] = useState(false);
  const [wrongly, setWrongly] = useState(false);
  const put = (next: Surgery, typing?: string) => {
    steps.put(next, typing);
    // «تم اليوم» has its own way back: «تراجع» is for what was written.
    if (next.done !== s.done) steps.settle('');
  };
  const lines = surgeryLines(s);
  const words = lines.join('\n');
  const added = noted === words;
  const out = going(s);
  const stay = staying(s);
  const wrong = differs(s, charged);
  const piece = unsaidRoot(s);
  const kind = noKind(s);
  const readOnly = reads !== undefined;
  const price = s.other
    ? (s.other.price ?? '')
    : `${String(out.length * 900).replace(/\B(?=(\d{3})+$)/g, ',')} ل.ت`;
  const act = s.other
    ? 'تم اليوم'
    : out.length === 0
      ? 'لم يُقلع شيء'
      : `تم اليوم: قلع ${teethWords(out)}`;
  return (
    <>
      <div className="b2-between">
        <div>
          <h2 className="b2-title">{title(s)}</h2>
          <p className="text-caption text-text-muted">
            ما لا تكتبه يبقى «لم يُذكر»، ولا يُفترض عنه شيء.
          </p>
        </div>
        <span className="b2-tags">
          {s.done ? <Badge tone="success">أُنجز 05/01/2027</Badge> : null}
          <Button variant="ghost" startIcon="arrow-back" onClick={onBack}>
            رجوع إلى الأسنان
          </Button>
        </span>
      </div>
      {readOnly ? (
        <Callout
          title="وُقّعت الزيارة، فلا تتغير هذه الملاحظة"
          action={<Button size="sm">اكتب ملحقًا</Button>}
        >
          التصحيح ملحق يذكر هذه العملية باسمها، ويبقى الأصل مقروءًا.
        </Callout>
      ) : null}
      {offline ? (
        <Callout tone="warning" icon="wifi-slash" title="لا شبكة الآن، والتسجيل مستمر">
          الملاحظة محفوظة مشفّرة على هذا الجهاز، وتُرسل بعد القلع نفسه حين تعود الشبكة.
        </Callout>
      ) : null}
      {s.done && !readOnly ? (
        <Callout
          tone="success"
          title={s.other ? 'تم اليوم' : `سُجّل ${teethWords(out)} مقلوعًا`}
          action={<ToGive to="give-cut" />}
        >
          {`${price ? `أُضيف ${price} إلى حساب الزيارة. ` : 'لم يُضف شيء إلى الحساب: ما كُتب بالكلمات لا سعر له، فأضف خدمة إن أردت. '}${stay.length > 0 ? `بقي قلع ${teethWords(stay)} مخططًا له. ` : ''}${mustOff(s) ? `القطب باقية حتى ${s.off}. ` : ''}يمكنك إكمال الملاحظة والتراجع حتى توقّع الزيارة.`}
        </Callout>
      ) : null}
      {s.done && piece.length > 0 ? (
        <Callout tone="warning" title="بقيت قطعة من جذر، وليست على المخطط">
          {`مكان ${teethWords(piece)}. سجّلها من بطاقة السن أدناه، حتى يراها كل طبيب بعدك.`}
        </Callout>
      ) : null}
      {wrong.length > 0 ? (
        <Callout tone="warning" title="النوع يخالف ما في الخطة">
          {`في الخطة «قلع ${charged}»، وكتبت أن قلع ${teethWords(wrong)} ${wrong[0]?.way ?? ''}. السعر لا يتغير وحده: عدّل الخطة إن لزم.`}
        </Callout>
      ) : null}
      <div className="b2-plan" data-last>
        <div className="b2-stack">
          {readOnly ? (
            <Written s={s} />
          ) : (
            <>
              {s.teeth.map((t) => (
                <ToothBox
                  key={t.n}
                  t={t}
                  stands={s.done ? (out.includes(t) ? 'out' : 'stays') : undefined}
                  onTooth={(next) => {
                    put({ ...s, teeth: s.teeth.map((x) => (x.n === t.n ? next : x)) });
                  }}
                />
              ))}
              <Operation s={s} onS={put} />
            </>
          )}
        </div>
        <div className="b2-stack">
          <Box title="الحساب">
            {!s.other && out.length === 0 ? (
              <p>لا يُضاف شيء: لم يُقلع سن. يبقى القلع مخططًا له بسعره.</p>
            ) : price ? (
              <p>
                {s.done
                  ? `أُضيف ${price} إلى حساب الزيارة.`
                  : `يُضاف ${price} عند «تم اليوم»${s.other ? '، من قائمة العيادة' : '، كما في الخطة'}. كتابة الملاحظة وحدها لا تُحسب.`}
              </p>
            ) : (
              <p>لا سعر لهذا العمل. أضف خدمة إلى حساب الزيارة إن أردت.</p>
            )}
          </Box>
          {mustOff(s) ? (
            <Box title="القطب">
              <p>{`عددها ${s.sewn}، وموعد إزالتها في ${s.off}.`}</p>
              <Line icon="info">يبقى على ملف المريض أنها موجودة حتى تُسجَّل إزالتها في زيارة.</Line>
              <div>
                <Button size="sm" startIcon="calendar-plus">
                  احجز المراجعة
                </Button>
              </div>
            </Box>
          ) : null}
        </div>
      </div>
      {readOnly ? (
        <BackBar onBack={onBack} />
      ) : (
        <section aria-label="إنهاء العملية" className="v-bar border-border-default bg-bg-surface">
          {s.done ? null : (
            <Button
              variant="primary"
              size="lg"
              startIcon="check"
              disabled={!s.other && out.length === 0}
              onClick={() => {
                put(doneToday(s));
              }}
            >
              {act}
            </Button>
          )}
          <Button
            size="lg"
            disabled={lines.length === 0 || added}
            onClick={() => {
              setNote(true);
            }}
          >
            {added ? 'أُضيف إلى الملاحظة' : 'أضف إلى الملاحظة'}
          </Button>
          {s.done ? (
            <Button
              variant="ghost"
              size="lg"
              startIcon="restart"
              onClick={() => {
                put(undone(s));
              }}
            >
              تراجع عن «تم اليوم»
            </Button>
          ) : null}
          <Button
            variant="ghost"
            size="lg"
            startIcon="restart"
            disabled={steps.undo === undefined}
            onClick={steps.undo}
          >
            {s.done ? 'تراجع عن آخر كتابة' : 'تراجع'}
          </Button>
          <span className="text-caption text-text-muted">
            {`${kind.length > 0 ? `اختر نوع قلع ${teethWords(kind)}: هو وحده المطلوب. ` : ''}${
              s.done
                ? 'أُنجز. ما زالت الملاحظة مفتوحة حتى التوقيع.'
                : s.other
                  ? 'يُحفظ ما تكتبه وحده.'
                  : 'السن لا يصير مقلوعًا على المخطط إلا بزر «تم اليوم».'
            }`}
          </span>
          {offline ? (
            <Badge tone="warning">ينتظر الإرسال</Badge>
          ) : (
            <Icon name="cloud-check" label="محفوظ" />
          )}
          {s.done ? null : (
            <Menu
              onAction={() => {
                setWrongly(true);
              }}
            >
              <MenuTrigger icon="dots" variant="ghost" aria-label="خيارات العملية" />
              <MenuContent>
                <MenuItem value="mistake">بدأت خطأً</MenuItem>
              </MenuContent>
            </Menu>
          )}
        </section>
      )}
      {wrongly ? (
        <Why
          title="بدأت العملية خطأً؟"
          text="تُغلق الملاحظة، ويعود كل سن كما كان. يبقى مقروءًا في تاريخه أن ملاحظة فُتحت وأُغلقت، ولماذا."
          ok="أغلق الملاحظة"
          offered={['سن أو مكان آخر هو المقصود', 'ضغطة غير مقصودة']}
          onOk={onMistake}
          onClose={() => {
            setWrongly(false);
          }}
        />
      ) : null}
      {note ? (
        <NoteDialog
          lines={lines}
          section="المعاينة والإجراء"
          onAdd={() => {
            onNoted(words);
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
