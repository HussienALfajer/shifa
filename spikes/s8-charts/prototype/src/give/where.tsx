// Where a given paper is seen afterwards: reception's papers of the day, the patient's file, the
// tooth; and the question at signing when something offered was not given.
import { Badge, Button, Callout } from '@shifa/ui';
import { useState } from 'react';
import { Ask, Box } from '../plans/ask.tsx';
import { Crumbs, Line, openCase, PatientHead } from '../plans/frame.tsx';
import { numbered } from '../plans/model.ts';

const PAPERS = [
  {
    no: '2027-000029',
    kind: 'تعليمات للمريض',
    who: 'مريضة تجريبية · ملف 1077',
    at: '09:50',
    take: true,
  },
  { no: '2027-000412', kind: 'وصفة طبية', who: 'مريض تجريبي · ملف 1042', at: '11:40', take: false },
  {
    no: '2027-000031',
    kind: 'تعليمات للمريض',
    who: 'مريض تجريبي · ملف 1042',
    at: '11:42',
    take: false,
  },
  {
    no: '2027-000032',
    kind: 'تعليمات للمريض',
    who: 'مريض تجريبي · ملف 1042',
    at: '11:42',
    take: false,
  },
] as const;
/** `again`: a copy was asked for, and the first one is out all the same. */
type Print = 'asked' | 'out' | 'again';
export function DeskPapers() {
  const [state, setState] = useState<Readonly<Record<string, Print>>>({ '2027-000031': 'out' });
  const [taken, setTaken] = useState(false);
  return (
    <div className="v-visit">
      <Crumbs way={['الاستقبال', 'أوراق اليوم']} />
      <h1 className="b2-title">أوراق اليوم</h1>
      <ul className="b2-rows b2-boxed bg-bg-surface border-border-default">
        {PAPERS.map((p) => {
          const print = state[p.no];
          const set = (v?: Print) => {
            setState(
              Object.fromEntries([
                ...Object.entries(state).filter(([no]) => no !== p.no),
                ...(v ? [[p.no, v] as const] : []),
              ]),
            );
          };
          return (
            <li key={p.no} className="b2-row">
              <div className="b2-what">
                <b>{p.take && !taken ? 'استردّ الورقة من المريض' : p.kind}</b>
                <span className="text-caption text-text-muted">
                  {`${p.take ? `${p.kind} · ` : ''}${p.who}`}
                </span>
                <span className="text-caption text-text-muted">
                  {`الرقم ${numbered(p.no)} · د. سمر العلي · ${p.at}`}
                </span>
                <span className="b2-tags">
                  {p.take ? (
                    <Badge tone={taken ? 'neutral' : 'danger'}>
                      {taken ? 'استُردّت' : 'ألغتها الطبيبة بعد طباعتها'}
                    </Badge>
                  ) : (
                    <Badge tone={print === 'out' ? 'success' : 'warning'}>
                      {print === 'out' ? 'طُبعت' : print === 'asked' ? 'هل خرجت الورقة؟' : 'لم تُطبع'}
                    </Badge>
                  )}
                </span>
              </div>
              <div className="v-acts">
                {p.take ? (
                  taken ? null : (
                    <Button
                      size="sm"
                      startIcon="check"
                      onClick={() => {
                        setTaken(true);
                      }}
                    >
                      استُردّت
                    </Button>
                  )
                ) : print === 'asked' || print === 'again' ? (
                  <>
                    <Button
                      size="sm"
                      onClick={() => {
                        set('out');
                      }}
                    >
                      خرجت
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        set(print === 'again' ? 'out' : undefined);
                      }}
                    >
                      لم تخرج
                    </Button>
                  </>
                ) : (
                  <Button
                    size="sm"
                    startIcon="printer"
                    onClick={() => {
                      set(print === 'out' ? 'again' : 'asked');
                    }}
                  >
                    {print === 'out' ? 'اطبع نسخة' : 'اطبعها'}
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <Line icon="eye-slash">
        يرى الاستقبال «تعليمات للمريض» برقمها، دون العلاج الذي أُعطيت بعده. يطبعها ولا يغيّرها.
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
                ['تعليمات: بين جلستين لسحب العصب', 'أُلغيت: ليست لهذا العلاج'],
              ] as const
            ).map(([what, how]) => (
              <li key={what} className="b2-row" data-gone={how.startsWith('أُلغيت')}>
                <div className="b2-what">
                  <b>{what}</b>
                  <span className="text-caption text-text-muted">{how}</span>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    openCase(
                      what.startsWith('قلع')
                        ? 'surgery-signed'
                        : how.startsWith('أُلغيت')
                          ? 'give-cancelled'
                          : 'give-given',
                    );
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
            لم تُعطَ تعليمات في هذه الزيارة.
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
