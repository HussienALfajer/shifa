// Shifa's six texts with their two reviews, in the admin web.
import { Badge, Button, DatePicker, EmptyState, Input, Select } from '@shifa/ui';
import { useState } from 'react';
import { Ask, Box } from './ask.tsx';
import { GENERAL_TEXT, KINDS, PULL_TEXT } from './consent-text.ts';
import { Crumbs, Line } from './frame.tsx';

export function ShifaText({ kind, onClose }: { kind: string; onClose: () => void }) {
  const text = [PULL_TEXT, GENERAL_TEXT].find((t) => t.kind === kind);
  return (
    <Ask title={`نص شفاء: ${kind}`} wide no="إغلاق" onClose={onClose}>
      {text ? (
        <Box title={text.title}>
          {text.parts.map(([t, l]) => (
            <section key={t}>
              <h3>{t}</h3>
              <p>{l.join(' ')}</p>
            </section>
          ))}
        </Box>
      ) : (
        <EmptyState
          icon="file-text"
          title="لم يُكتب هذا النص في الرسوم"
          description="تُكتب النصوص الباقية عند البناء، ثم يراجعها طبيب ومحامٍ."
        />
      )}
    </Ask>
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
        <ShifaText
          kind={open}
          onClose={() => {
            setOpen(undefined);
          }}
        />
      ) : null}
    </div>
  );
}
