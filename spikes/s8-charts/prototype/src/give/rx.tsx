// The prescription with dental templates first; a warning is read before the lines are taken, and
// every check of the prescription runs on them as on any other.
import { Badge, Button, Callout, EmptyState } from '@shifa/ui';
import { useState } from 'react';
import { Ask, Box } from '../plans/ask.tsx';
import { Crumbs, Line, openCase } from '../plans/frame.tsx';
import { DENTAL, GENERAL, type RxLine, type RxTemplate } from './rx-model.ts';

export type RxCase = 'rx' | 'warning' | 'allergy' | 'child' | 'hidden' | 'other';
export function Rx({ id }: { id: RxCase }) {
  const allergic = id === 'allergy';
  const [lines, setLines] = useState<readonly RxLine[]>([]);
  const [last, setLast] = useState<readonly RxLine[]>();
  const [ask, setAsk] = useState<RxTemplate | undefined>(
    id === 'warning'
      ? DENTAL.find((t) => t.id === 'spread')
      : allergic
        ? DENTAL.find((t) => t.id === 'spread-no')
        : undefined,
  );
  const dentist = id !== 'other';
  const child = id === 'child';
  const off = child || id === 'hidden';
  const meets = (l: RxLine) => allergic && l.family === 'penicillin';
  const take = (t: RxTemplate) => {
    setLast(lines);
    setLines([...lines, ...t.lines]);
    setAsk(undefined);
  };
  const twice = (l: RxLine) => lines.filter((x) => x.id === l.id).length > 1;
  return (
    <div className="v-visit">
      <Crumbs way={['دوري', child ? 'طفل تجريبي' : 'مريض تجريبي', 'الزيارة', 'وصفة']} />
      <section className="v-slim border-border-default bg-bg-surface" aria-label="هوية المريض">
        <h1>{child ? 'طفل تجريبي' : 'مريض تجريبي'}</h1>
        <span className="text-caption text-text-muted">
          {child ? 'ملف 1061 · ذكر · 9 سنوات · 28 كغ' : 'ملف 1042 · ذكر · 42 سنة · 81 كغ'}
        </span>
        {child ? (
          <Badge>لا حساسية معروفة</Badge>
        ) : (
          <Badge tone="danger" icon="warning">
            {allergic ? 'حساسية شديدة: بنسلين' : 'مضاد تخثر: وارفارين'}
          </Badge>
        )}
      </section>
      <h2 className="b2-title">وصفة جديدة</h2>
      <div className="b2-plan" data-last>
        <div className="b2-stack">
          <Box
            title="الأدوية"
            end={lines.length > 0 ? <Badge>{String(lines.length)}</Badge> : null}
          >
            {lines.length === 0 ? (
              <EmptyState
                icon="medicines"
                title="لا دواء بعد"
                description={
                  child ? 'ابحث عن الدواء واكتب جرعته بحسب الوزن.' : 'ابحث عن دواء، أو خذ قالبًا.'
                }
              />
            ) : (
              <ul className="b2-rows">
                {lines.map((l, i) => (
                  <li key={`${l.id}-${String(i)}`} className="b2-row">
                    <div className="b2-what">
                      <b>{l.name}</b>
                      <bdi dir="ltr" className="text-caption g-latin">
                        {l.drug}
                      </bdi>
                      <span className="text-caption text-text-muted">{l.how}</span>
                      {meets(l) ? (
                        <Line icon="warning" tone="warn">
                          من مجموعة البنسلين، والمريض يتحسس منها.
                        </Line>
                      ) : null}
                      {twice(l) ? (
                        <Line icon="warning" tone="warn">
                          الدواء مكرر في هذه الوصفة.
                        </Line>
                      ) : null}
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setLast(lines);
                        setLines(lines.filter((_, k) => k !== i));
                      }}
                    >
                      احذفه
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <div className="v-acts">
              <Button size="sm" startIcon="plus">
                أضف دواء
              </Button>
              {last ? (
                <Button
                  size="sm"
                  variant="ghost"
                  startIcon="restart"
                  onClick={() => {
                    setLines(last);
                    setLast(undefined);
                  }}
                >
                  تراجع
                </Button>
              ) : null}
            </div>
            <Line icon="info">يقارن النظام الحساسية وحدها. لا يفحص تداخل الأدوية ولا الجرعات.</Line>
          </Box>
        </div>
        <div className="b2-stack">
          {dentist ? (
            <Box title="قوالب الأسنان من شفاء">
              {off ? (
                child ? (
                  <>
                    <p>
                      <b>هذه القوالب للبالغين وحدهم.</b>
                    </p>
                    <p className="text-text-muted">
                      جرعة الطفل تُحسب من وزنه، ولا يحسبها النظام. اكتب الدواء بنفسك.
                    </p>
                  </>
                ) : (
                  <p className="text-text-muted">
                    تنتظر مراجعة صيدلي أو طبيب. قوالبك التي حفظتها بنفسك تعمل كالمعتاد.
                  </p>
                )
              ) : (
                <ul className="b2-rows">
                  {DENTAL.map((t) => (
                    <li key={t.id} className="b2-row">
                      <div className="b2-what">
                        <b>{t.name}</b>
                        <span className="text-caption text-text-muted">
                          {t.lines.map((l) => l.name).join('، ')}
                        </span>
                        <span className="b2-tags">
                          {t.lines.some(meets) ? (
                            <Badge tone="danger">فيه بنسلين، والمريض يتحسس منه</Badge>
                          ) : null}
                          {t.warning ? <Badge tone="warning">اقرأ التنبيه أولًا</Badge> : null}
                        </span>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => {
                          if (t.warning) setAsk(t);
                          else take(t);
                        }}
                      >
                        خذه
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </Box>
          ) : null}
          {child || id === 'hidden' ? null : (
            <Box title="قوالب عامة من شفاء">
              <ul className="b2-rows">
                {GENERAL.map((g) => (
                  <li key={g} className="b2-row">
                    <b>{g}</b>
                    <Button size="sm">خذه</Button>
                  </li>
                ))}
              </ul>
            </Box>
          )}
          <Box title="قوالبي">
            <ul className="b2-rows">
              <li className="b2-row">
                <div className="b2-what">
                  <b>بعد زرعة</b>
                  <span className="text-caption text-text-muted">استعملته 12 مرة</span>
                </div>
                <Button size="sm">خذه</Button>
              </li>
            </ul>
          </Box>
        </div>
      </div>
      <section aria-label="إنهاء الوصفة" className="v-bar border-border-default bg-bg-surface">
        <Button variant="primary" size="lg" disabled={lines.length === 0}>
          راجعها وأصدرها
        </Button>
        <Button
          size="lg"
          onClick={() => {
            openCase(child ? 'give-child' : 'give');
          }}
        >
          تعليمات للمريض
        </Button>
        <span className="text-caption text-text-muted">
          ما تأخذه من قالب مسودة: عدّله أو احذفه قبل الإصدار.
        </span>
      </section>
      {ask ? (
        <Ask
          title={`قالب: ${ask.name}`}
          ok={`خذ ${ask.lines.length === 1 ? 'الدواء' : `الأدوية (${String(ask.lines.length)})`}`}
          onOk={() => {
            take(ask);
          }}
          onClose={() => {
            setAsk(undefined);
          }}
        >
          {ask.lines.some(meets) ? (
            <Callout tone="danger" title="المريض يتحسس من البنسلين">
              في هذا القالب دواء من مجموعته. هناك قالب آخر اسمه «التهاب ينتشر، مع حساسية بنسلين».
            </Callout>
          ) : null}
          <Callout tone="warning" title="اقرأ قبل أن تأخذه">
            <ul className="g-points">
              {ask.warning?.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </Callout>
          <ul className="b2-rows">
            {ask.lines.map((l) => (
              <li key={l.id} className="b2-row">
                <div className="b2-what">
                  <b>{l.name}</b>
                  <bdi dir="ltr" className="text-caption g-latin">
                    {l.drug}
                  </bdi>
                  <span className="text-caption text-text-muted">{l.how}</span>
                </div>
              </li>
            ))}
          </ul>
          <Line icon="info">هذا تنبيه مكتوب، وليس فحصًا لهذا المريض. القرار لك.</Line>
        </Ask>
      ) : null}
    </div>
  );
}
