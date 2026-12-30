// «اختبارات العصب»: one tooth at a time, with the others to compare in sight, and the diagnosis that
// the dentist picks. Nothing here suggests one.
import {
  Badge,
  Button,
  Callout,
  DecimalField,
  EmptyState,
  Icon,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  ToggleChip,
} from '@shifa/ui';
import { useState } from 'react';
import { BackBar } from '../care/asking.tsx';
import { NoteDialog } from '../care/exam.tsx';
import type { Steps } from '../care/steps.ts';
import { Box } from '../plans/ask.tsx';
import { Line } from '../plans/frame.tsx';
import { toothName } from '../words.ts';
import { Chips } from './field.tsx';
import {
  APEX,
  answerOf,
  BESIDE,
  type Mouthful,
  NOT_DONE,
  PULP,
  TESTS,
  type Test,
  type TestId,
  type Tests,
  tested,
  testLines,
} from './tests-model.ts';

function Grid({ teeth, said, on }: { teeth: readonly string[]; said: Mouthful; on?: string }) {
  return (
    <div className="k-scroll">
      <table className="k-grid">
        <thead>
          <tr>
            <th scope="col">الاختبار</th>
            {teeth.map((n) => (
              <th key={n} scope="col" data-on={n === on}>{`السن ${n}`}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[...TESTS, { id: 'sinus' as const, name: 'مجرى قيحي' }].map((t) => (
            <tr key={t.id}>
              <th scope="row">{t.name}</th>
              {teeth.map((n) => {
                const v = answerOf(said, n, t.id);
                return (
                  <td key={n} data-on={n === on} data-none={v === ''}>
                    {v === '' ? NOT_DONE : /^\d+$/.test(v) ? `استجاب عند ${v}` : v}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TestRow({
  test: t,
  tooth,
  value,
  onValue,
}: {
  test: Test;
  tooth: string;
  value: string;
  onValue: (v: string, typing?: string) => void;
}) {
  return (
    <li className="c-row" data-open={value === ''}>
      <div className="c-ask">
        <div className="c-name">
          <b>{t.name}</b>
          {t.number ? (
            <span className="text-caption text-text-muted">الرقم الذي استجاب عنده</span>
          ) : null}
        </div>
        <div role="group" aria-label={`${t.name}، السن ${tooth}`} className="c-says">
          {value === '' ? <Badge tone="outline">{NOT_DONE}</Badge> : null}
          {t.number ? (
            <div className="k-number">
              <DecimalField
                aria-label={`${t.name}، السن ${tooth}، الرقم`}
                scale={0}
                min="0"
                max="80"
                value={/^\d+$/.test(value) ? value : ''}
                onValueChange={(v) => {
                  onValue(v, `${tooth}-${t.id}`);
                }}
              />
            </div>
          ) : null}
          {t.answers.map((a) => (
            <ToggleChip
              key={a}
              pressed={value === a}
              onClick={() => {
                onValue(value === a ? '' : a);
              }}
            >
              {a}
            </ToggleChip>
          ))}
        </div>
      </div>
    </li>
  );
}

export function TestsPage({
  steps,
  reads,
  offline = false,
  noted,
  onNoted,
  canStart,
  onStart,
  onBack,
}: {
  steps: Steps<Tests>;
  reads?: 'signed' | 'other' | undefined;
  offline?: boolean;
  noted: string | undefined;
  onNoted: (words: string) => void;
  /** No canal treatment is open on this tooth yet. */
  canStart: boolean;
  onStart: () => void;
  onBack: () => void;
}) {
  const all = steps.now;
  const main = all.teeth[0] ?? '46';
  const [on, setOn] = useState(main);
  const [note, setNote] = useState(false);
  const tooth = all.teeth.includes(on) ? on : main;
  const readOnly = reads !== undefined;
  const put = (next: Tests, typing?: string) => {
    steps.put(next, typing);
  };
  const write = (t: TestId | 'sinus', v: string, typing?: string) => {
    put(tested(all, tooth, t, v), typing);
  };
  const free = BESIDE.filter(([n]) => !all.teeth.includes(n));
  const lines = testLines(all);
  const words = lines.join('\n');
  const added = noted === words;
  const [old, ...older] = all.before;
  return (
    <>
      <div className="b2-between">
        <div>
          <h2 className="b2-title">{`اختبارات العصب، السن ${main}`}</h2>
          <p className="text-caption text-text-muted">{toothName(Number(main))}</p>
        </div>
        <Button variant="ghost" startIcon="arrow-back" onClick={onBack}>
          رجوع إلى الأسنان
        </Button>
      </div>
      {offline ? (
        <Callout tone="warning" icon="wifi-slash" title="لا شبكة الآن، والتسجيل مستمر">
          ما تكتبه محفوظ مشفّرًا على هذا الجهاز ويُرسل وحده حين تعود الشبكة.
        </Callout>
      ) : null}
      {reads === 'signed' ? (
        <Callout title="وُقّعت الزيارة، فلا تتغير هذه الاختبارات">
          أعدها في الزيارة القادمة إن لزم. تبقى هذه بيومها للمقارنة.
        </Callout>
      ) : null}
      <div className="b2-plan" data-last>
        <div className="b2-stack">
          {readOnly ? null : (
            <Box title="النتيجة">
              <div role="group" aria-label="أي سن؟" className="c-says">
                {all.teeth.map((n) => (
                  <ToggleChip
                    key={n}
                    pressed={n === tooth}
                    onClick={() => {
                      setOn(n);
                    }}
                  >
                    {n === main ? `السن ${n}` : `للمقارنة: ${n}`}
                  </ToggleChip>
                ))}
                {free.length > 0 ? (
                  <Menu
                    onAction={(n) => {
                      put({ ...all, teeth: [...all.teeth, n] });
                      setOn(n);
                    }}
                  >
                    <MenuTrigger variant="ghost">قارن بسن آخر</MenuTrigger>
                    <MenuContent>
                      {free.map(([n, why]) => (
                        <MenuItem key={n} value={n}>{`السن ${n}، ${why}`}</MenuItem>
                      ))}
                    </MenuContent>
                  </Menu>
                ) : null}
              </div>
              <ul className="c-rows">
                {TESTS.map((t) => (
                  <TestRow
                    key={`${tooth}-${t.id}`}
                    test={t}
                    tooth={tooth}
                    value={answerOf(all.now, tooth, t.id)}
                    onValue={(v, typing) => {
                      write(t.id, v, typing);
                    }}
                  />
                ))}
                <TestRow
                  test={{ id: 'cold', name: 'مجرى قيحي في اللثة', answers: ['لا', 'نعم'] }}
                  tooth={tooth}
                  value={answerOf(all.now, tooth, 'sinus')}
                  onValue={(v) => {
                    write('sinus', v);
                  }}
                />
              </ul>
              <Line icon="info">
                ما لم تضغطه يُكتب «لم يُجرَ»، وهو غير «لا استجابة». اضغط الجواب ثانية لتمحوه.
              </Line>
            </Box>
          )}
          <Box title="اليوم، بجانب ما يُقارن به">
            {lines.length === 0 ? (
              <EmptyState icon="tooth" title="لم يُجرَ اختبار اليوم" />
            ) : (
              <Grid teeth={all.teeth} said={all.now} on={tooth} />
            )}
          </Box>
        </div>
        <div className="b2-stack">
          <Box title={`تشخيص السن ${main}`}>
            {readOnly ? (
              <p>
                <b>{[all.pulp, all.apex].filter(Boolean).join('، ') || 'لم يُذكر'}</b>
              </p>
            ) : (
              <>
                <Chips
                  label="اللب"
                  options={PULP}
                  value={all.pulp}
                  onValue={(pulp) => {
                    put({ ...all, pulp });
                  }}
                />
                <Chips
                  label="حول الذروة"
                  options={APEX}
                  value={all.apex}
                  onValue={(apex) => {
                    put({ ...all, apex });
                  }}
                />
                <Line icon="info">التشخيص تختاره أنت. لا يقترحه النظام من الاختبارات.</Line>
              </>
            )}
          </Box>
          <Box title="أيام سابقة">
            {old ? (
              <>
                <b>{`في ${old.day}، ${old.by}`}</b>
                <Grid
                  teeth={Object.keys(old.said).toSorted((a) => (a === main ? -1 : 1))}
                  said={old.said}
                />
                {older.length > 0 ? (
                  <Button size="sm" variant="ghost">{`أيام أقدم (${String(older.length)})`}</Button>
                ) : null}
              </>
            ) : (
              <p className="text-text-muted">لا اختبارات سابقة لهذا السن.</p>
            )}
          </Box>
        </div>
      </div>
      {readOnly ? (
        <BackBar onBack={onBack} />
      ) : (
        <section aria-label="بعد الاختبارات" className="v-bar border-border-default bg-bg-surface">
          {canStart ? (
            <Button variant="primary" size="lg" onClick={onStart}>
              {`ابدأ سحب عصب السن ${main}`}
            </Button>
          ) : null}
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
              steps.undo?.();
            }}
          >
            تراجع
          </Button>
          <span className="text-caption text-text-muted">
            تبقى الاختبارات في تاريخ السن، بدأ علاج أم لم يبدأ.
          </span>
          <Icon name="cloud-check" label="محفوظ" />
        </section>
      )}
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
