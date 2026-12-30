// The surgery note: what happened to each tooth, then what is said once for the whole operation. It
// never takes a tooth out by itself: «تم اليوم» does.
import { Badge, Button, Callout, Icon } from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import { BackBar } from '../care/asking.tsx';
import { NoteDialog } from '../care/exam.tsx';
import type { Steps } from '../care/steps.ts';
import { Box } from '../plans/ask.tsx';
import { Line } from '../plans/frame.tsx';
import {
  differs,
  going,
  type Surgery,
  staying,
  surgeryLines,
  teethWords,
  title,
  type Way,
} from './surgery-model.ts';
import { Operation, ToothBox } from './surgery-parts.tsx';

function Written({ s }: { s: Surgery }) {
  const lines = surgeryLines(s);
  return (
    <Box title="ما كُتب عن العملية">
      <ul className="b2-rows">
        {lines.map((l) => (
          <li key={l} className="b2-row">
            {l}
          </li>
        ))}
      </ul>
    </Box>
  );
}

export function SurgeryPage({
  steps,
  charged,
  reads,
  offline = false,
  notice,
  onBack,
}: {
  steps: Steps<Surgery>;
  /** The kind of extraction the plan holds. */
  charged: Way;
  reads?: 'signed' | undefined;
  offline?: boolean;
  notice?: ReactNode;
  onBack: () => void;
}) {
  const s = steps.now;
  const [note, setNote] = useState(false);
  const [added, setAdded] = useState(false);
  const put = (next: Surgery, typing?: string) => {
    setAdded(false);
    steps.put(next, typing);
  };
  const lines = surgeryLines(s);
  const out = going(s);
  const stay = staying(s);
  const wrong = differs(s, charged);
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
      {notice}
      {s.done && !readOnly ? (
        <Callout tone="success" title={s.other ? 'تم اليوم' : `سُجّل ${teethWords(out)} مقلوعًا`}>
          {`${price ? `أُضيف ${price} إلى حساب الزيارة. ` : 'لم يُضف شيء إلى الحساب: ما كُتب بالكلمات لا سعر له، فأضف خدمة إن أردت. '}${stay.length > 0 ? `بقي قلع ${teethWords(stay)} مخططًا له. ` : ''}${s.thread === 'تُزال' ? `القطب باقية حتى ${s.off}. ` : ''}يمكنك إكمال الملاحظة والتراجع حتى توقّع الزيارة.`}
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
            {price ? (
              <p>
                {s.done
                  ? `أُضيف ${price} إلى حساب الزيارة.`
                  : `يُضاف ${price} عند «تم اليوم»${s.other ? '، من قائمة العيادة' : '، كما في الخطة'}. كتابة الملاحظة وحدها لا تُحسب.`}
              </p>
            ) : (
              <p>لا سعر لهذا العمل. أضف خدمة إلى حساب الزيارة إن أردت.</p>
            )}
          </Box>
          {s.thread === 'تُزال' ? (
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
                put({ ...s, done: true });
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
          <Button
            variant="ghost"
            size="lg"
            startIcon="restart"
            disabled={steps.undo === undefined}
            onClick={() => {
              setAdded(false);
              steps.undo?.();
            }}
          >
            تراجع
          </Button>
          <span className="text-caption text-text-muted">
            {s.done
              ? 'أُنجز. ما زالت الملاحظة مفتوحة حتى التوقيع.'
              : s.other
                ? 'يُحفظ ما تكتبه وحده.'
                : 'السن لا يصير مقلوعًا على المخطط إلا بزر «تم اليوم».'}
          </span>
          {offline ? (
            <Badge tone="warning">ينتظر الإرسال</Badge>
          ) : (
            <Icon name="cloud-check" label="محفوظ" />
          )}
        </section>
      )}
      {note ? (
        <NoteDialog
          lines={lines}
          section="المعاينة والإجراء"
          onAdd={() => {
            setAdded(true);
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
