// The admin web of B-03: Shifa's instructions, the dental templates and the safety questions, each
// list a version that no clinic sees before its review is recorded.
import { Badge, Button, Callout, DatePicker, Input, Select } from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import { RISKS, type RiskKey } from '../care/model.ts';
import { groupsFor, type Question } from '../care/questions.ts';
import { Ask, Box } from '../plans/ask.tsx';
import { Crumbs, Line } from '../plans/frame.tsx';
import { DENTAL } from './rx-model.ts';
import { Sheet } from './sheet.tsx';
import { HANDOUTS, handout } from './texts.ts';

const JOBS = {
  dentist: ['طبيب أسنان'],
  drug: ['صيدلي', 'طبيب'],
} as const;
interface Done {
  name: string;
  job: string;
  on: string;
}
/** One list of the platform: its version, its review, and whether clinics see it. */
function Version({
  title,
  about,
  who,
  start,
  open = false,
  held,
  children,
}: {
  title: string;
  about: string;
  who: keyof typeof JOBS;
  start?: Done | undefined;
  open?: boolean;
  /** Why it cannot be opened yet, though reviewed. */
  held?: string | undefined;
  children: ReactNode;
}) {
  const [done, setDone] = useState<Done | undefined>(start);
  const [live, setLive] = useState(start !== undefined);
  const [ask, setAsk] = useState(open);
  const [name, setName] = useState('');
  const [job, setJob] = useState<string>(JOBS[who][0]);
  const [day, setDay] = useState<string | null>('2027-01-05');
  return (
    <div className="v-visit">
      <Crumbs way={['إدارة شفاء', 'القوائم السريرية', title]} />
      <h1 className="b2-title">{title}</h1>
      <p className="text-caption text-text-muted">{about}</p>
      <Box
        title="النسخة 2027.1"
        end={
          <Badge tone={live ? 'success' : 'warning'}>
            {live ? 'مفتوحة للعيادات' : 'مخفية عن العيادات'}
          </Badge>
        }
      >
        <p>
          {done
            ? `راجعها ${done.name}، ${done.job}، في ${done.on}.`
            : `لم تُراجَع بعد. تحتاج مراجعة ${JOBS[who].join(' أو ')}.`}
        </p>
        <div className="v-acts">
          {done ? (
            <Button
              disabled={held !== undefined && !live}
              onClick={() => {
                setLive(!live);
              }}
            >
              {live ? 'أخفها عن العيادات' : 'افتحها للعيادات'}
            </Button>
          ) : (
            <Button
              variant="primary"
              onClick={() => {
                setAsk(true);
              }}
            >
              سجّل المراجعة
            </Button>
          )}
        </div>
        {held && done && !live ? (
          <Line icon="warning" tone="warn">
            {held}
          </Line>
        ) : null}
        <Line icon="info">
          تعديل كلمة واحدة نسخة جديدة تحتاج مراجعة جديدة. تبقى النسخة المراجَعة مستعملة إلى ذلك
          الحين.
        </Line>
      </Box>
      {children}
      {ask ? (
        <Ask
          title={`مراجعة: ${title}`}
          text="سجّلها بعد أن يقرأ المراجع القائمة كلها ويوافق عليها. يُحفظ اسمك معها."
          ok="سجّل المراجعة"
          off={name.trim() === '' || !day}
          onOk={() => {
            setDone({
              name: name.trim(),
              job,
              on: (day ?? '').split('-').reverse().join('/'),
            });
            setAsk(false);
          }}
          onClose={() => {
            setAsk(false);
          }}
        >
          <Input label="اسم المراجع" required value={name} onValueChange={setName} />
          <Select
            label="المهنة"
            items={JOBS[who].map((j) => ({ value: j, label: j }))}
            value={job}
            onValueChange={(v) => {
              setJob(v ?? JOBS[who][0]);
            }}
          />
          <DatePicker label="يوم المراجعة" required value={day} onValueChange={setDay} />
          <Line icon="info">
            لا تُفتح للعيادات بهذا وحده: زر «افتحها للعيادات» خطوة ثانية بعدها.
          </Line>
        </Ask>
      ) : null}
    </div>
  );
}

export function AdminHandouts({ review = false }: { review?: boolean }) {
  const [read, setRead] = useState<string>();
  return (
    <Version
      title="تعليمات للمريض"
      about="ثمانية نصوص يأخذها المريض بعد العلاج. لا تراها العيادات قبل أن يراجعها طبيب أسنان."
      who="dentist"
      open={review}
    >
      <ul className="b2-rows b2-boxed bg-bg-surface border-border-default">
        {HANDOUTS.map((h) => (
          <li key={h.id} className="b2-row">
            <div className="b2-what">
              <b>{h.title}</b>
              <span className="text-caption text-text-muted">{`تُعرض بعد: ${h.of}`}</span>
            </div>
            <Button
              size="sm"
              onClick={() => {
                setRead(h.id);
              }}
            >
              اقرأ النص
            </Button>
          </li>
        ))}
      </ul>
      {read ? (
        <Ask
          title="كما يقرؤها المريض"
          wide
          no="إغلاق"
          onClose={() => {
            setRead(undefined);
          }}
        >
          <Sheet h={handout(read)} line="" state="sample" />
        </Ask>
      ) : null}
    </Version>
  );
}

export function AdminRx() {
  const [listOpen, setListOpen] = useState(false);
  return (
    <Version
      title="قوالب وصفات الأسنان"
      about="للبالغين وحدهم، ولأطباء الأسنان وحدهم. لا تُفتح قبل قائمة الأدوية نفسها."
      who="drug"
      held={listOpen ? undefined : 'افتح قائمة الأدوية أولًا: القوالب تأخذ أدويتها منها.'}
    >
      {listOpen ? null : (
        <Callout
          tone="warning"
          title="قائمة الأدوية مخفية عن العيادات"
          action={
            <Button
              size="sm"
              onClick={() => {
                setListOpen(true);
              }}
            >
              للمعاينة: افتح القائمة
            </Button>
          }
        >
          القوالب تأخذ أدويتها من تلك القائمة، فلا تظهر للأطباء قبلها ولو رُوجعت.
        </Callout>
      )}
      <ul className="b2-rows b2-boxed bg-bg-surface border-border-default">
        {DENTAL.map((t) => (
          <li key={t.id} className="b2-row">
            <div className="b2-what">
              <b>{t.name}</b>
              {t.lines.map((l) => (
                <span key={l.id} className="text-caption">
                  {`${l.name} `}
                  <bdi dir="ltr">{l.drug}</bdi>
                  {`: ${l.how}`}
                </span>
              ))}
              {t.warning ? (
                <span className="text-caption text-text-muted">
                  {`التنبيه: ${t.warning.join(' ')}`}
                </span>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </Version>
  );
}

const riskOf = (q: Question): RiskKey | undefined => q.item({}).risk;
export function AdminQuestions() {
  return (
    <Version
      title="أسئلة السلامة"
      about="الأسئلة 25 في خمس مجموعات، وللمرأة سؤالان آخران. مع كل خطر جملة تقول لطبيب الأسنان ماذا يتأكد منه ومع من."
      who="dentist"
      start={{ name: 'د. اسم تجريبي', job: 'طبيب أسنان', on: '04/01/2027' }}
    >
      {groupsFor(true).map((g) => (
        <Box key={g.id} title={g.short} end={<Badge>{String(g.questions.length)}</Badge>}>
          <ul className="b2-rows">
            {g.questions.map((q) => {
              const risk = riskOf(q);
              const r = risk ? RISKS[risk] : undefined;
              return (
                <li key={q.id} className="b2-row">
                  <div className="b2-what">
                    <b>{q.name}</b>
                    {r ? (
                      <>
                        <span className="b2-tags">
                          <Badge tone="warning">{r.word}</Badge>
                        </span>
                        <span className="text-caption">{`قبل القلع: ${r.advice.pull}`}</span>
                        <span className="text-caption">{`قبل سحب العصب: ${r.advice.canal}`}</span>
                        <span className="text-caption text-text-muted">{`المصدر: ${r.source}`}</span>
                      </>
                    ) : (
                      <span className="text-caption text-text-muted">
                        يُكتب في الملف دون جملة تنبيه.
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Box>
      ))}
    </Version>
  );
}
