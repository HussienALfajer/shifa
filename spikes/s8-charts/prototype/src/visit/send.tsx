// Sending the mouth to the patient's app, inside «ما يراه المريض» of a signed visit (A-11b): a preview,
// one press, and what became of it. Nothing goes by itself.
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Badge,
  Button,
  Callout,
  Dialog,
  DialogContent,
} from '@shifa/ui';
import { useState } from 'react';
import { DOCTOR } from './examples.ts';
import type { Mouth } from './mouth.ts';
import { PatientMouth } from './patient-mouth.tsx';
import type { Release } from './release.ts';
import type { Listener } from './tell.ts';

export function SendDialog({
  mouth,
  to,
  account,
  again,
  onSend,
  onClose,
}: {
  mouth: Mouth;
  to: Listener;
  /** Somebody follows this file from the app. */
  account: boolean;
  again: boolean;
  onSend: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={again ? 'إرسال المخطط من جديد' : 'إرسال مخطط الأسنان إلى المريض'}
        description="هكذا يراه المريض في تطبيقه. لا يصله تشخيصك ولا ملاحظاتك ولا ما أُنهي لأنه خطأ."
        closeLabel="إغلاق"
      >
        <div className="v-form">
          {account ? null : (
            <Callout tone="warning" title="لم يربط المريض حسابًا بعد">
              يُحفظ المخطط، ويظهر له حين يربط ملفه.
            </Callout>
          )}
          <div className="v-phone pa" role="group" aria-label="كما يراه المريض">
            <h2>مخطط أسناني</h2>
            <p className="pa-quiet">{`كما سجّلته ${DOCTOR} يوم 28/12/2026`}</p>
            <PatientMouth mouth={mouth} to={to} />
          </div>
          <div className="v-acts v-foot">
            <Button variant="primary" onClick={onSend}>
              {account ? 'أرسله إلى المريض' : 'احفظه للمريض'}
            </Button>
            <Button variant="ghost" onClick={onClose}>
              ليس الآن
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ReleaseCard({
  release,
  changed,
  signed,
  mine,
  account,
  onSend,
  onWithdraw,
}: {
  release: Release;
  /** The mouth is no longer what was sent. */
  changed: boolean;
  signed: boolean;
  /** Only the dentist who signed the visit sends and withdraws. */
  mine: boolean;
  account: boolean;
  onSend: () => void;
  onWithdraw: () => void;
}) {
  const [asks, setAsks] = useState(false);
  const { state, at, opened, versions } = release;
  const badge =
    state === 'withdrawn'
      ? { label: 'مسحوب', tone: 'neutral' as const }
      : state === 'none'
        ? { label: 'لم يُرسل', tone: 'neutral' as const }
        : !account
          ? { label: 'بانتظار حساب المريض', tone: 'warning' as const }
          : opened
            ? { label: 'فُتح', tone: 'success' as const }
            : { label: 'ظاهر للمريض', tone: 'info' as const };
  return (
    <section className="v-panel border-border-default bg-bg-surface" aria-label="ما يراه المريض">
      <header>
        <h2>ما يراه المريض: مخطط الأسنان</h2>
        <Badge tone={badge.tone}>{badge.label}</Badge>
      </header>
      {changed ? (
        <Callout tone="warning" title="تغيّر الفم بعد الإرسال">
          عند المريض نسخة {at}. أرسل الجديدة لتحل محلها، أو اسحب القديمة.
        </Callout>
      ) : null}
      <p>
        {!signed
          ? 'يُرسل المخطط بعد توقيع الزيارة. لا يصل المريض شيء من تلقاء نفسه.'
          : state === 'none'
            ? 'لم يُرسل المخطط من هذه الزيارة. تراه أولًا كما سيراه المريض، ثم ترسله.'
            : state === 'withdrawn'
              ? `سُحب ${at}. يختفي من الهاتف عند أول اتصال، ويبقى في السجل أنك أرسلته وسحبته.`
              : !account
                ? `حُفظ ${at}. يظهر للمريض حين يربط ملفه بحساب.`
                : `أُرسل ${at}${versions > 1 ? `، النسخة ${String(versions)}` : ''}. ${opened ? `فتحه المريض ${opened}.` : 'لم يُفتح بعد.'}`}
      </p>
      {!mine ? <p>{`يرسله أو يسحبه ${DOCTOR}، الطبيب الذي وقّع الزيارة.`}</p> : null}
      {signed && mine ? (
        <div className="v-acts">
          {state === 'sent' && !changed ? null : (
            <Button variant="primary" onClick={onSend}>
              {state === 'none' ? 'أرسل المخطط إلى المريض' : 'أرسله من جديد'}
            </Button>
          )}
          {state === 'sent' ? (
            <Button
              variant="ghost"
              onClick={() => {
                setAsks(true);
              }}
            >
              اسحبه
            </Button>
          ) : null}
        </div>
      ) : null}
      {asks ? (
        <AlertDialog
          open
          onOpenChange={(open) => {
            if (!open) setAsks(false);
          }}
        >
          <AlertDialogContent
            title="سحب مخطط الأسنان؟"
            description={`${opened ? `فتحه المريض ${opened}، فقد يكون رآه أو صوّره.` : 'لم يُفتح بعد.'} يختفي من الهاتف عند أول اتصال.`}
          >
            <AlertDialogCancel>رجوع</AlertDialogCancel>
            <AlertDialogAction
              onAction={() => {
                setAsks(false);
                onWithdraw();
                return Promise.resolve();
              }}
            >
              اسحبه
            </AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>
      ) : null}
    </section>
  );
}
