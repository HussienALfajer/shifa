// «نصوص الموافقات» of a clinic, and Shifa's six texts with their two reviews in the admin web.
import { Badge, Button, Callout, DatePicker, EmptyState, Input, Select, Textarea } from '@shifa/ui';
import { useState } from 'react';
import { Ask, Box } from './ask.tsx';
import { KINDS, PULL_TEXT } from './consent-text.ts';
import { Crumbs, Line } from './frame.tsx';

const FIELDS = [
  'ما الذي سنفعله',
  'لماذا',
  'ما قد يحدث بعده',
  'حلول أخرى',
  'إن لم تفعل شيئًا',
] as const;
function Editor({
  kind,
  onSave,
  onClose,
}: {
  kind: string;
  onSave: () => void;
  onClose: () => void;
}) {
  const old = kind === 'قلع' ? PULL_TEXT : undefined;
  const [title, setTitle] = useState(old?.title ?? `موافقة على ${kind}`);
  const [parts, setParts] = useState<Readonly<Record<string, string>>>(
    Object.fromEntries((old?.parts ?? []).map(([k, v]) => [k, v.join('\n')])),
  );
  const [say, setSay] = useState(old?.say ?? '');
  const [see, setSee] = useState(false);
  const empty = FIELDS.filter((f) => !(parts[f] ?? '').trim());
  return (
    <Ask
      title={`نص العيادة: ${kind}`}
      text={old ? 'يُحفظ كنسخة 4. ما وُقّع من قبل يبقى على نصه.' : 'كلام بسيط يفهمه المريض وحده.'}
      wide
      ok={old ? 'احفظ النسخة 4' : 'احفظ النص'}
      off={empty.length > 0 || say.trim() === ''}
      onOk={onSave}
      onClose={onClose}
    >
      <Callout tone="warning" title="لا تراجع شفاء نص العيادة">
        ما فيه على مسؤولية العيادة. الأفضل أن يقرأه محامٍ قبل أن يوقّعه مريض.
      </Callout>
      {see ? (
        <article className="bc-text bc-look border-border-default">
          <h1>{title}</h1>
          {FIELDS.map((f) => (
            <section key={f}>
              <h2>{f}</h2>
              <p className="bc-lines">{parts[f] ?? '—'}</p>
            </section>
          ))}
          <p className="bc-say">{say}</p>
        </article>
      ) : (
        <>
          <Input label="العنوان" required value={title} onValueChange={setTitle} />
          {FIELDS.map((f) => (
            <Textarea
              key={f}
              label={f}
              required
              value={parts[f] ?? ''}
              onValueChange={(v) => {
                setParts({ ...parts, [f]: v });
              }}
              hint={f === 'ما قد يحدث بعده' ? 'كل خطر في سطر.' : undefined}
            />
          ))}
          <Textarea label="ما يوقّع عليه المريض" required value={say} onValueChange={setSay} />
        </>
      )}
      <div>
        <Button
          size="sm"
          startIcon={see ? 'pencil' : 'eye'}
          onClick={() => {
            setSee(!see);
          }}
        >
          {see ? 'عد إلى الكتابة' : 'كما يقرؤه المريض'}
        </Button>
      </div>
    </Ask>
  );
}

export function ClinicTexts({ id }: { id: 'usual' | 'ready' | 'edit' | 'versions' }) {
  const [kind, setKind] = useState<string | undefined>(id === 'edit' ? 'قلع' : undefined);
  const [own, setOwn] = useState<readonly string[]>(['قلع', 'عامة']);
  const [old, setOld] = useState(id === 'versions');
  const ready = id === 'ready';
  return (
    <div className="v-visit">
      <Crumbs way={['الإعدادات', 'نصوص الموافقات']} />
      <h1 className="b2-title">نصوص الموافقات</h1>
      <p className="text-caption text-text-muted">
        ما يقرؤه المريض ويوقّعه قبل العلاج. نص العيادة، إن وُجد، يُعرض قبل نص شفاء.
      </p>
      {ready ? null : (
        <Callout title="نصوص شفاء لم تُفتح بعد">
          تنتظر مراجعة طبيب أسنان ومحامٍ سوري. إلى ذلك الحين يكتب صاحب العيادة أو طبيب الأسنان نصه.
        </Callout>
      )}
      <ul className="b2-rows b2-boxed bg-bg-surface border-border-default">
        {KINDS.map((k) => {
          const has = own.includes(k);
          return (
            <li key={k} className="b2-row">
              <div className="b2-what">
                <b>{k}</b>
                <span className="b2-tags">
                  {has ? (
                    <Badge tone="success">{`نص العيادة، نسخة ${k === 'قلع' ? '3' : '1'}`}</Badge>
                  ) : ready ? (
                    <Badge tone="info">نص شفاء، راجعه طبيب ومحامٍ</Badge>
                  ) : (
                    <Badge tone="warning">لا نص</Badge>
                  )}
                </span>
              </div>
              <div className="v-acts">
                {has ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setOld(true);
                    }}
                  >
                    النسخ السابقة
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  onClick={() => {
                    setKind(k);
                  }}
                >
                  {has ? 'عدّله' : 'اكتب نص العيادة'}
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      {kind ? (
        <Editor
          kind={kind}
          onClose={() => {
            setKind(undefined);
          }}
          onSave={() => {
            setOwn([...new Set([...own, kind])]);
            setKind(undefined);
          }}
        />
      ) : null}
      {old ? (
        <Ask
          title="نسخ نص «قلع»"
          text="لا تُحذف نسخة، لأن مرضى وقّعوا عليها."
          no="إغلاق"
          onClose={() => {
            setOld(false);
          }}
        >
          <ul className="b2-rows">
            {[
              ['نسخة 3', 'د. سمر العلي، 20/12/2026 · وقّع عليها 14 مريضًا', true],
              ['نسخة 2', 'د. سمر العلي، 02/11/2026 · وقّع عليها 31 مريضًا', false],
              ['نسخة 1', 'صاحب العيادة، 14/10/2026 · وقّع عليها 3 مرضى', false],
            ].map(([n, w, now]) => (
              <li key={String(n)} className="b2-row">
                <div className="b2-what">
                  <b>{n}</b>
                  <span className="text-caption text-text-muted">{w}</span>
                </div>
                {now ? <Badge tone="success">المستعملة الآن</Badge> : null}
              </li>
            ))}
          </ul>
        </Ask>
      ) : null}
    </div>
  );
}

type Who = 'dentist' | 'lawyer';
interface Review {
  name: string;
  on: string;
}
const WHO: Readonly<Record<Who, string>> = { dentist: 'طبيب أسنان', lawyer: 'محامٍ سوري' };
export function AdminTexts({ id }: { id: 'usual' | 'review' }) {
  const [done, setDone] = useState<Readonly<Record<string, Partial<Record<Who, Review>>>>>({
    قلع: { dentist: { name: 'د. اسم تجريبي', on: '18/12/2026' } },
    عامة: {
      dentist: { name: 'د. اسم تجريبي', on: '18/12/2026' },
      lawyer: { name: 'الأستاذ اسم تجريبي', on: '22/12/2026' },
    },
  });
  const [ask, setAsk] = useState<{ kind: string; who: Who } | undefined>(
    id === 'review' ? { kind: 'قلع', who: 'lawyer' } : undefined,
  );
  const [name, setName] = useState('');
  const [day, setDay] = useState<string | null>('2026-12-29');
  const [open, setOpen] = useState<string>();
  return (
    <div className="v-visit">
      <Crumbs way={['إدارة شفاء', 'القوائم السريرية', 'نصوص الموافقات']} />
      <h1 className="b2-title">نصوص الموافقات</h1>
      <p className="text-caption text-text-muted">
        لا ترى العيادات نصًا قبل مراجعتين: طبيب أسنان ومحامٍ سوري. كل نسخة جديدة تحتاجهما من جديد،
        وتبقى النسخة المراجَعة مستعملة إلى ذلك الحين.
      </p>
      <ul className="b2-rows b2-boxed bg-bg-surface border-border-default">
        {KINDS.map((k) => {
          const of = done[k] ?? {};
          const both = of.dentist && of.lawyer;
          return (
            <li key={k} className="b2-row">
              <div className="b2-what">
                <span className="b2-tags">
                  <b>{k}</b>
                  <Badge tone={both ? 'success' : 'warning'}>
                    {both ? 'مفتوح للعيادات' : 'مخفي عن العيادات'}
                  </Badge>
                </span>
                <span className="text-caption text-text-muted">
                  {(['dentist', 'lawyer'] as const)
                    .map((w) => {
                      const r = of[w];
                      return `${WHO[w]}: ${r ? `${r.name}، ${r.on}` : 'لم يراجعه بعد'}`;
                    })
                    .join(' · ')}
                </span>
              </div>
              <div className="v-acts">
                {(['dentist', 'lawyer'] as const).map((w) =>
                  of[w] ? null : (
                    <Button
                      key={w}
                      size="sm"
                      onClick={() => {
                        setAsk({ kind: k, who: w });
                      }}
                    >
                      {w === 'dentist' ? 'سجّل مراجعة طبيب' : 'سجّل مراجعة محامٍ'}
                    </Button>
                  ),
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setOpen(k);
                  }}
                >
                  اقرأ النص
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      {ask ? (
        <Ask
          title={`مراجعة ${WHO[ask.who]} لنص «${ask.kind}»`}
          text="سجّلها بعد أن يقرأ النص كاملًا ويوافق عليه. يُحفظ اسمك معها."
          ok="سجّل المراجعة"
          off={name.trim() === '' || !day}
          onOk={() => {
            setDone({
              ...done,
              [ask.kind]: {
                ...done[ask.kind],
                [ask.who]: { name, on: (day ?? '').split('-').reverse().join('/') },
              },
            });
            setName('');
            setAsk(undefined);
          }}
          onClose={() => {
            setAsk(undefined);
          }}
        >
          <Input label="اسم المراجع" required value={name} onValueChange={setName} />
          <Select
            label="المهنة"
            items={[{ value: ask.who, label: WHO[ask.who] }]}
            value={ask.who}
            disabled
          />
          <DatePicker label="يوم المراجعة" required value={day} onValueChange={setDay} />
          {done[ask.kind] && Object.keys(done[ask.kind] ?? {}).length > 0 ? (
            <Line icon="info">هذه المراجعة الثانية: يُفتح النص للعيادات فورًا.</Line>
          ) : null}
        </Ask>
      ) : null}
      {open ? (
        <Ask
          title={`نص شفاء: ${open}`}
          wide
          no="إغلاق"
          onClose={() => {
            setOpen(undefined);
          }}
        >
          {open === 'قلع' ? (
            <Box title={PULL_TEXT.title}>
              {PULL_TEXT.parts.map(([t, l]) => (
                <section key={t}>
                  <h3>{t}</h3>
                  <p>{l.join(' ')}</p>
                </section>
              ))}
            </Box>
          ) : (
            <EmptyState
              icon="file-text"
              title="كُتب نص «قلع» وحده لهذه الرسوم"
              description="تُكتب النصوص الباقية عند البناء، ثم يراجعها طبيب ومحامٍ."
            />
          )}
        </Ask>
      ) : null}
    </div>
  );
}
