// Where a given paper is seen afterwards: reception's papers of the day, the patient's file, the
// tooth; and the question at signing when something offered was not given.
import { Badge, Button, Callout } from '@shifa/ui';
import { useState } from 'react';
import { Ask, Box } from '../plans/ask.tsx';
import { Crumbs, Line, openCase, PatientHead } from '../plans/frame.tsx';

const PAPERS = [
  ['وصفة طبية', 'مريض تجريبي', '11:40', 'لم تُطبع'],
  ['تعليمات للمريض', 'مريض تجريبي', '11:42', 'طُبعت عند الطبيبة'],
  ['تقرير طبي', 'مريضة تجريبية', '10:15', 'طُبعت'],
] as const;
export function DeskPapers() {
  const [done, setDone] = useState<readonly string[]>([]);
  return (
    <div className="v-visit">
      <Crumbs way={['الاستقبال', 'أوراق اليوم']} />
      <h1 className="b2-title">أوراق اليوم</h1>
      <ul className="b2-rows b2-boxed bg-bg-surface border-border-default">
        {PAPERS.map(([kind, who, at, state]) => (
          <li key={kind} className="b2-row">
            <div className="b2-what">
              <b>{kind}</b>
              <span className="text-caption text-text-muted">{`${who} · د. سمر العلي · ${at}`}</span>
              <span className="b2-tags">
                <Badge tone={state === 'لم تُطبع' && !done.includes(kind) ? 'warning' : 'success'}>
                  {done.includes(kind) ? 'طُبعت الآن' : state}
                </Badge>
              </span>
            </div>
            <Button
              size="sm"
              startIcon="printer"
              onClick={() => {
                setDone([...done, kind]);
              }}
            >
              {state === 'لم تُطبع' ? 'اطبعها' : 'اطبعها ثانية'}
            </Button>
          </li>
        ))}
      </ul>
      <Line icon="eye-slash">
        يرى الاستقبال «تعليمات للمريض» وحدها، دون العلاج الذي أُعطيت بعده. يطبعها ولا يغيّرها.
      </Line>
    </div>
  );
}

export function FilePapers() {
  return (
    <div className="v-visit">
      <Crumbs way={['المرضى', 'مريض تجريبي', 'السجل السريري']} />
      <PatientHead />
      <div className="c-two">
        <h2 className="sr-only">السجل السريري</h2>
        <Box title="الخط الزمني، 05/01/2027">
          <ul className="b2-rows">
            {(
              [
                ['قلع السن 38', 'د. سمر العلي، ملاحظة القلع محفوظة'],
                ['تعليمات: بعد جراحة فيها قطب', 'أُعطيت مطبوعة، وفي تطبيق المريض'],
                ['تعليمات: بعد قلع سن', 'سُحبت: ليست لهذا العلاج'],
              ] as const
            ).map(([what, how]) => (
              <li key={what} className="b2-row" data-gone={how.startsWith('سُحبت')}>
                <div className="b2-what">
                  <b>{what}</b>
                  <span className="text-caption text-text-muted">{how}</span>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    openCase(how.startsWith('سُحبت') ? 'give-back' : 'give-given');
                  }}
                >
                  اقرأها
                </Button>
              </li>
            ))}
          </ul>
        </Box>
        <Box title="تاريخ السن 38" end={<Badge>مقلوع 05/01/2027</Badge>}>
          <p>قلع جراحي، ثلاث قطب.</p>
          <p className="text-caption text-text-muted">
            أُعطيت بعده تعليمات «بعد جراحة فيها قطب»، في اليوم نفسه.
          </p>
        </Box>
      </div>
    </div>
  );
}

export function SignGive() {
  const [open, setOpen] = useState(true);
  const [signed, setSigned] = useState(false);
  return (
    <div className="v-visit">
      <Crumbs way={['دوري', 'مريض تجريبي', 'الزيارة']} />
      <PatientHead />
      <div className="c-one">
        <h2 className="sr-only">الزيارة</h2>
        {signed ? (
          <Callout tone="success" title="وُقّعت الزيارة">
            لم تُعطَ تعليمات. تستطيع إعطاءها من السجل السريري ما دام المريض هنا.
          </Callout>
        ) : (
          <Box title="زيارة اليوم">
            <p>قلع السن 38، وجلسة أولى لسحب عصب السن 46.</p>
            <div>
              <Button
                variant="primary"
                onClick={() => {
                  setOpen(true);
                }}
              >
                وقّع الزيارة
              </Button>
            </div>
          </Box>
        )}
      </div>
      {open && !signed ? (
        <Ask
          title="قبل التوقيع"
          text="تعليمات تناسب عمل اليوم ولم تُعطَ. لا يمنعك هذا من التوقيع."
          ok="راجعها وأعطها"
          no="وقّع دونها"
          onOk={() => {
            openCase('give');
          }}
          onNo={() => {
            setSigned(true);
          }}
          onClose={() => {
            setOpen(false);
          }}
        >
          <Line icon="file-text">بعد جراحة فيها قطب.</Line>
          <Line icon="file-text">بين جلستين لسحب العصب.</Line>
        </Ask>
      ) : null}
    </div>
  );
}
