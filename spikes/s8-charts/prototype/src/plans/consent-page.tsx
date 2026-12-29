// What the patient holds: the text alone, large, until a member takes the tablet back.
import { Button, Callout, Checkbox, Icon, Input, PasswordInput, Select } from '@shifa/ui';
import { useEffect, useRef, useState } from 'react';
import { Ask } from './ask.tsx';
import { DOCTOR_LINE, PULL_TEXT, TEETH_WORDS } from './consent-text.ts';
import { Line } from './frame.tsx';
import { DOCTOR } from './model.ts';
import { SignPad } from './sign-pad.tsx';

export type PageCase =
  | 'read'
  | 'sign'
  | 'guardian'
  | 'unable'
  | 'offline'
  | 'left'
  | 'locked'
  | 'thanks'
  | 'back';

export function ConsentPage({ id }: { id: PageCase }) {
  const [step, setStep] = useState<'read' | 'thanks' | 'left'>(
    id === 'left' ? 'left' : id === 'thanks' || id === 'back' ? 'thanks' : 'read',
  );
  const [read, setRead] = useState(false);
  const [signed, setSigned] = useState(false);
  const [online, setOnline] = useState(id !== 'offline');
  const [other, setOther] = useState(id === 'unable');
  const child = id === 'guardian';
  const [name, setName] = useState(child || id === 'unable' ? '' : 'مريض تجريبي');
  const [kin, setKin] = useState<string | null>(null);
  const [why, setWhy] = useState<string | null>(null);
  const [asks, setAsks] = useState(id === 'back');
  const [word, setWord] = useState('');
  const [wrong, setWrong] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const pad = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const mark = end.current;
    if (!mark) return;
    const seen = new IntersectionObserver((all) => {
      if (all.some((e) => e.isIntersecting)) setRead(true);
    });
    seen.observe(mark);
    if (['sign', 'guardian', 'unable', 'offline'].includes(id)) pad.current?.scrollIntoView();
    return () => {
      seen.disconnect();
    };
  }, [id, step]);
  const by = child || other;
  const ready =
    read &&
    signed &&
    online &&
    name.trim() !== '' &&
    (!by || kin !== null) &&
    (!other || why !== null);

  const back = asks ? (
    <Ask
      title="لطاقم العيادة"
      text="اكتب كلمة مرور د. سمر العلي لتعود إلى شفاء."
      ok="عد إلى الزيارة"
      off={word === ''}
      no={step === 'read' ? 'أكمل القراءة' : 'إلغاء'}
      onOk={() => {
        setWrong(true);
      }}
      onClose={() => {
        setAsks(false);
        setWrong(false);
      }}
    >
      <PasswordInput
        label="كلمة المرور"
        value={word}
        onValueChange={setWord}
        error={wrong ? 'في هذه الرسوم لا تُقبل كلمة مرور. في البرنامج تعود إلى الزيارة.' : undefined}
      />
      <Line icon="info">
        {step === 'thanks'
          ? 'الموافقة محفوظة. نسيت الكلمة؟ سجّل الخروج.'
          : 'نسيتها؟ سجّل الخروج، وتبقى الموافقة غير الموقّعة مسودة في الزيارة.'}
      </Line>
      <div>
        <Button size="sm" variant="ghost" startIcon="sign-out">
          سجّل الخروج
        </Button>
      </div>
    </Ask>
  ) : null;
  const foot = (
    <div className="bc-foot">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => {
          setAsks(true);
        }}
      >
        لطاقم العيادة
      </Button>
    </div>
  );
  if (id === 'locked')
    return (
      <div className="bc bg-bg-surface">
        <div className="bc-end">
          <Icon name="file-text" />
          <h1>الجهاز عند مريض يقرأ موافقته</h1>
          <p>لا يُفتح شيء من شفاء على هذا الحساب حتى يعود الجهاز إلى طاقم العيادة.</p>
          <Button
            size="lg"
            onClick={() => {
              setAsks(true);
            }}
          >
            استعد الجهاز بكلمة المرور
          </Button>
        </div>
        {back}
      </div>
    );
  if (step !== 'read')
    return (
      <div className="bc bg-bg-surface">
        <div className="bc-end" role="status">
          <Icon name={step === 'thanks' ? 'check-circle' : 'file-text'} />
          <h1>{step === 'thanks' ? 'شكرًا، وُقّعت الموافقة' : 'لم توقّع، ولا بأس'}</h1>
          <p>
            {step === 'thanks'
              ? 'أعد الجهاز إلى طاقم العيادة. لك أن تطلب نسخة مطبوعة.'
              : 'تحدّث مع طبيبك واسأله ما تشاء. أعد الجهاز إلى طاقم العيادة.'}
          </p>
          {step === 'left' ? (
            <Button
              size="lg"
              onClick={() => {
                setStep('read');
              }}
            >
              عد إلى النص
            </Button>
          ) : null}
        </div>
        {foot}
        {back}
      </div>
    );
  return (
    <div className="bc bg-bg-surface">
      <header className="bc-head border-border-default">
        <b>مجمع النجار الطبي</b>
        <span className="text-text-muted">{DOCTOR}</span>
      </header>
      <article className="bc-text">
        <h1>{PULL_TEXT.title}</h1>
        <p className="bc-who bg-bg-surface-raised">
          <b>{child ? 'طفل تجريبي' : 'مريض تجريبي'}</b>
          <br />
          {child ? 'السن 75: الرحى اللبنية الثانية السفلية اليسرى' : TEETH_WORDS}
        </p>
        {PULL_TEXT.parts.map(([title, lines]) => (
          <section key={title}>
            <h2>{title}</h2>
            {lines.length > 1 ? (
              <ul>
                {lines.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            ) : (
              <p>{lines[0]}</p>
            )}
          </section>
        ))}
        {child ? null : (
          <section>
            <h2>كلمة من طبيبتك</h2>
            <p>{DOCTOR_LINE}</p>
          </section>
        )}
      </article>
      <div className="bc-sign" ref={pad}>
        <p className="bc-say">{PULL_TEXT.say}</p>
        {child ? null : (
          <Checkbox
            checked={other}
            onCheckedChange={(on) => {
              setOther(on);
              setName(on ? '' : 'مريض تجريبي');
            }}
          >
            يوقّع عني شخص آخر لأني لا أستطيع التوقيع
          </Checkbox>
        )}
        <div className="b2-pair">
          <Input
            label={by ? 'اسم من يوقّع' : 'اسمك'}
            required
            value={name}
            onValueChange={setName}
          />
          {by ? (
            <Select
              label="صلته بالمريض"
              required
              items={['الأب', 'الأم', 'الزوج أو الزوجة', 'ابن أو ابنة', 'وصي'].map((v) => ({
                value: v,
                label: v,
              }))}
              value={kin}
              onValueChange={setKin}
            />
          ) : null}
          {other ? (
            <Select
              label="لماذا لا يوقّع المريض؟"
              required
              items={['لا يستطيع الكتابة', 'لا يستطيع القراءة', 'حالته الصحية'].map((v) => ({
                value: v,
                label: v,
              }))}
              value={why}
              onValueChange={setWhy}
            />
          ) : null}
        </div>
        <SignPad key={String(online)} label="وقّع هنا بإصبعك أو بالقلم" onSigned={setSigned} />
        <div ref={end} />
        {online ? null : (
          <Callout
            tone="warning"
            icon="wifi-slash"
            title="لا اتصال بالإنترنت"
            action={
              <Button
                size="sm"
                onClick={() => {
                  setOnline(true);
                  setSigned(false);
                }}
              >
                حاول من جديد
              </Button>
            }
          >
            اقرأ النص على مهل. يمكنك التوقيع حين يعود الاتصال. لم يُحفظ شيء بعد.
          </Callout>
        )}
        {ready || !online ? null : (
          <Line icon="info">
            {read
              ? 'اكتب الاسم ووقّع في المربع، ثم اضغط «أوافق وأوقّع».'
              : 'اقرأ النص حتى آخره أولًا.'}
          </Line>
        )}
        <div className="v-acts">
          <Button
            variant="primary"
            size="lg"
            disabled={!ready}
            onClick={() => {
              setStep('thanks');
            }}
          >
            أوافق وأوقّع
          </Button>
          <Button
            size="lg"
            onClick={() => {
              setSigned(false);
              setStep('left');
            }}
          >
            لا أريد التوقيع الآن
          </Button>
        </div>
      </div>
      {foot}
      {back}
    </div>
  );
}
