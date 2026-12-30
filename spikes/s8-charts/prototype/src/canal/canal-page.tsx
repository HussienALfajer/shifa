// «سحب العصب»: one page for the whole treatment, whichever visit and whichever dentist it is.
import {
  Badge,
  Button,
  Callout,
  Icon,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  ToggleChip,
} from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import { BackBar } from '../care/asking.tsx';
import type { Steps } from '../care/steps.ts';
import { Box } from '../plans/ask.tsx';
import { Line } from '../plans/frame.tsx';
import { Adding, Stands } from './adding.tsx';
import { Clash, type Money } from './asks.tsx';
import { CanalAsks, type Shown } from './canal-asks.tsx';
import { CanalRow } from './canal-row.tsx';
import {
  CANALS,
  type Canal,
  type CanalState,
  filledWords,
  latin,
  live,
  missing,
  nameOf,
  noteOf,
  OTHER,
  PHASE,
  reopened,
  stateName,
  todayOf,
  unfilled,
  valueOf,
  type Work,
  written,
  wroteToday,
} from './model.ts';
import { SessionBox } from './session-box.tsx';
import { Films, MoneyBox, Sessions } from './side.tsx';

/** One press for every canal that was found. */
function AllAre({ work, onWork }: { work: Work; onWork: (w: Work) => void }) {
  const of = live(work).filter((c) => valueOf(c, 'state') !== 'missing');
  if (of.length < 2) return null;
  const all = (s: CanalState) => of.every((c) => todayOf(c, 'state') === s);
  return (
    <div role="group" aria-label="حالة القنوات كلها" className="c-says">
      <span className="text-caption text-text-muted">{`القنوات كلها (${String(of.length)}):`}</span>
      {(['shaped', 'medicated', 'filled'] as const).map((s) => (
        <ToggleChip
          key={s}
          pressed={all(s)}
          onClick={() => {
            const v = all(s) ? '' : s;
            onWork({
              ...work,
              canals: work.canals.map((c) => (of.includes(c) ? written(c, 'state', v) : c)),
            });
          }}
        >
          {stateName(s)}
        </ToggleChip>
      ))}
    </div>
  );
}

export type Notice = 'clash' | 'consent' | 'late' | 'offline';
export interface CanalProps {
  tooth: string;
  place: string;
  steps: Steps<Work>;
  /** Signed, or a doctor who only reads. */
  reads?: 'signed' | 'other' | undefined;
  money: Money;
  notices: readonly Notice[];
  /** What the tests say, beside the canals. */
  tests: ReactNode;
  /** The line of the safety questions, in every session (B-03a 8). */
  risks: ReactNode;
  /** A question that is open at once. */
  first?: Shown | undefined;
  onMoney: (m: Money) => void;
  onNotice: (n: Notice) => void;
  onBack: () => void;
}
export function CanalPage({
  tooth,
  place,
  steps,
  reads,
  money,
  notices,
  tests,
  risks,
  first,
  onMoney,
  onNotice,
  onBack,
}: CanalProps) {
  const [shown, setShown] = useState<Shown | undefined>(first);
  const [added, setAdded] = useState(false);
  const work = steps.now;
  const canals = live(work);
  const left = unfilled(work);
  // Finished today is still open to the pen: only signing locks it.
  const readOnly = reads !== undefined || !['open', 'finished'].includes(work.phase);
  const clash = notices.includes('clash');
  const offline = notices.includes('offline');
  const last = work.before[0];
  const put = (w: Work, typing?: string) => {
    setAdded(false);
    steps.put(w, typing);
  };
  const one = (id: string, change: (c: Canal) => Canal, typing?: string) => {
    put({ ...work, canals: work.canals.map((c) => (c.id === id ? change(c) : c)) }, typing);
  };
  const lines = noteOf(tooth, work);
  const ready = canals.length > 0 && left.length === 0 && !clash;
  const fresh = work.before.length === 0 && !wroteToday(work);
  const [word, tone] = PHASE[work.phase];
  const goOn =
    reads === undefined && ['stopped', 'unfinished'].includes(work.phase) ? (
      <Button
        size="sm"
        onClick={() => {
          put(reopened(work));
        }}
      >
        تابع العلاج
      </Button>
    ) : null;
  return (
    <>
      <div className="b2-between">
        <div>
          <h2 className="b2-title">{`سحب عصب السن ${tooth}`}</h2>
          <p className="text-caption text-text-muted">
            {`${place} · ${work.before.length === 0 ? 'الجلسة الأولى' : `الجلسة رقم ${String(work.before.length + 1)}، بدأ في ${work.before.at(-1)?.day ?? ''}`}`}
          </p>
        </div>
        <span className="b2-tags">
          <Badge tone={tone}>{word}</Badge>
          <Button variant="ghost" startIcon="arrow-back" onClick={onBack}>
            رجوع إلى الأسنان
          </Button>
        </span>
      </div>
      {reads === 'signed' ? (
        <Callout title="وُقّعت الزيارة، فلا تتغير هذه الجلسة">
          إن وجدت قيمة خاطئة فصحّحها في الزيارة القادمة. تبقى القديمة مقروءة وعليها السبب.
        </Callout>
      ) : null}
      {reads === 'other' ? (
        <Callout title="تقرأ العلاج ولا تعدّله">
          يكتبه طبيب الأسنان، ومن يأذن له من المساعدين.
        </Callout>
      ) : null}
      {offline ? (
        <Callout tone="warning" icon="wifi-slash" title="لا شبكة الآن، والتسجيل مستمر">
          ما تكتبه محفوظ مشفّرًا على هذا الجهاز ويُرسل وحده. إن ضغطت «اكتمل» الآن أُضيف إلى الحساب حين
          تعود الشبكة، مرة واحدة.
        </Callout>
      ) : null}
      {notices.includes('late') ? (
        <Callout tone="warning" title="لم يكتمل منذ 44 يومًا">
          آخر جلسة في 22/11/2026. لا يتصل النظام بالمريض وحده.
        </Callout>
      ) : null}
      {notices.includes('consent') ? (
        <Callout
          tone="warning"
          title="سحب المريض موافقته بعد الجلسة الأولى"
          action={
            <span className="v-acts">
              <Button
                size="sm"
                onClick={() => {
                  put({ ...work, consent: 'وقّع المريض من جديد' });
                  onNotice('consent');
                }}
              >
                وقّع من جديد
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  put({ ...work, consent: 'تابعت د. سمر العلي دون موافقة' });
                  onNotice('consent');
                }}
              >
                تابع دون موافقة
              </Button>
            </span>
          }
        >
          سحبها في 02/01/2027. نسألك مرة واحدة: ما تختاره يبقى حتى يكتمل العلاج، ويُحفظ معه اسمك.
        </Callout>
      ) : null}
      {work.consent ? (
        <Line icon="info">{`سحب المريض موافقته في 02/01/2027. ${work.consent}، 05/01/2027.`}</Line>
      ) : null}
      {clash ? (
        <Clash
          onPick={(mine) => {
            one('MB', (c) =>
              mine
                ? written(written(c, 'length', '19', OTHER), 'length', '20')
                : written(written(c, 'length', '20'), 'length', '19', OTHER),
            );
            onNotice('clash');
          }}
        />
      ) : null}
      {risks}
      {last?.next && work.phase === 'open' && reads === undefined ? (
        <Callout tone="warning" title={`ترك لك ${last.by} في ${last.day}`}>
          {last.next}
        </Callout>
      ) : null}
      <Stands work={work} act={goOn} />
      <div className="b2-plan" data-last>
        <div className="b2-stack">
          <Box
            title="القنوات"
            end={
              canals.length > 0 ? (
                <Badge tone={left.length + missing(work).length === 0 ? 'success' : 'neutral'}>
                  {filledWords(work)}
                </Badge>
              ) : null
            }
          >
            {readOnly ? null : <AllAre work={work} onWork={put} />}
            {canals.length > 0 ? (
              <ul className="c-rows">
                {canals.map((c) => (
                  <CanalRow
                    key={c.id}
                    canal={c}
                    readOnly={readOnly}
                    onCanal={(next, typing) => {
                      one(c.id, () => next, typing);
                    }}
                    onWrong={(field, label) => {
                      setShown({ what: 'wrong', canal: c, field, label });
                    }}
                    onGone={() => {
                      setShown({ what: 'gone', canal: c });
                    }}
                  />
                ))}
              </ul>
            ) : readOnly ? (
              <p className="text-text-muted">لم تُسجَّل قنوات.</p>
            ) : null}
            {work.canals
              .filter((c) => c.gone)
              .map((c) => (
                <Line key={c.id} icon="info">{`${nameOf(c)}: ليست قناة. ${c.gone ?? ''}`}</Line>
              ))}
            {readOnly ? null : (
              <Adding
                work={work}
                onAdd={(name) => {
                  const canal: Canal = {
                    id: `${name}-${String(work.canals.length)}`,
                    name,
                    has: {},
                  };
                  put({ ...work, canals: [...work.canals, written(canal, 'state', 'found')] });
                }}
              />
            )}
          </Box>
          {readOnly && !wroteToday(work) ? null : (
            <SessionBox work={work} readOnly={readOnly} onWork={put} />
          )}
        </div>
        <div className="b2-stack">
          <Sessions before={work.before} />
          <Films tooth={Number(tooth)} readOnly={readOnly} />
          {tests}
          <MoneyBox
            money={money}
            bill={work.bill}
            readOnly={readOnly}
            onPlan={() => {
              onMoney('plan');
            }}
          />
        </div>
      </div>
      {reads !== undefined || ['none', 'over', 'pull'].includes(work.phase) ? (
        <BackBar onBack={onBack} />
      ) : (
        <section aria-label="إنهاء الجلسة" className="v-bar border-border-default bg-bg-surface">
          {work.phase === 'open' ? (
            <Button
              variant={ready ? 'primary' : 'secondary'}
              size="lg"
              disabled={clash}
              {...(ready ? { startIcon: 'check' as const } : {})}
              onClick={() => {
                setShown({ what: 'finish' });
              }}
            >
              اكتمل العلاج
            </Button>
          ) : null}
          <Button
            size="lg"
            disabled={lines.length === 0 || added}
            onClick={() => {
              setShown({ what: 'note' });
            }}
          >
            {added ? 'أُضيف إلى الملاحظة' : 'أضف إلى الملاحظة'}
          </Button>
          <Button
            variant="ghost"
            size="lg"
            startIcon="restart"
            disabled={steps.undo === undefined && work.phase === 'open'}
            onClick={() => {
              setAdded(false);
              // Left and come back to: finishing or stopping can be taken back until signing.
              if (steps.undo) steps.undo();
              else steps.put(reopened(work));
            }}
          >
            تراجع
          </Button>
          <span className="text-caption text-text-muted">
            {clash
              ? 'اختر أولًا أي الطولين يبقى.'
              : work.phase !== 'open'
                ? 'يمكنك التراجع حتى توقّع الزيارة.'
                : canals.length === 0
                  ? 'ابدأ بالقنوات. كل ما تكتبه يُحفظ لحظة كتابته.'
                  : left.length > 0
                    ? `بقي ${left.map((c) => (CANALS[c.name] ? latin(c.name) : c.name)).join('، ')}. إن انتهت الجلسة فلا تضغط شيئًا: كل ما كتبته محفوظ.`
                    : missing(work).length > 0
                      ? 'حُشيت القنوات التي وُجدت.'
                      : 'حُشيت القنوات كلها.'}
          </span>
          {offline ? (
            <Badge tone="warning">ينتظر الإرسال</Badge>
          ) : (
            <Icon name="cloud-check" label="محفوظ" />
          )}
          {work.phase === 'open' ? (
            <Menu
              onAction={(v) => {
                setShown({ what: v === 'stop' ? 'stop' : 'mistake' });
              }}
            >
              <MenuTrigger icon="dots" variant="ghost" aria-label="خيارات العلاج" />
              <MenuContent>
                <MenuItem value="stop">أوقف العلاج</MenuItem>
                <MenuItem value="mistake" disabled={!fresh}>
                  بدأ خطأً
                </MenuItem>
              </MenuContent>
            </Menu>
          ) : null}
        </section>
      )}
      <CanalAsks
        shown={shown}
        tooth={tooth}
        work={work}
        money={money}
        lines={lines}
        onWork={put}
        onAdded={() => {
          setAdded(true);
        }}
        onClose={() => {
          setShown(undefined);
        }}
      />
    </>
  );
}
