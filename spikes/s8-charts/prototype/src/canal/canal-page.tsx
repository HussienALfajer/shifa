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
import type { Money } from './asks.tsx';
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
  PHASE,
  type Phase,
  reopened,
  stateName,
  todayOf,
  unfilled,
  valueOf,
  type Work,
  written,
  wroteToday,
} from './model.ts';
import { type Notice, Notices } from './notices.tsx';
import { SessionBox } from './session-box.tsx';
import { Films, MoneyBox, Sessions } from './side.tsx';

/** What takes the last great step back, in its own words. */
const BACK: Readonly<Partial<Record<Phase, string>>> = {
  finished: 'تراجع عن «اكتمل»',
  stopped: 'تراجع عن الإيقاف',
  mistake: 'تراجع عن «بدأ خطأً»',
};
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
  /** The lines that stand in the visit's note already. */
  noted: string | undefined;
  onNoted: (words: string) => void;
  marks: readonly string[];
  onMarks: (marks: readonly string[]) => void;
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
  noted,
  onNoted,
  marks,
  onMarks,
  onBack,
}: CanalProps) {
  const [shown, setShown] = useState<Shown | undefined>(first);
  const work = steps.now;
  const canals = live(work);
  const left = unfilled(work);
  // Finished today is still open to the pen: only signing locks it.
  const readOnly = reads !== undefined || !['open', 'finished'].includes(work.phase);
  const waits = (work.asks ?? []).length > 0;
  const offline = notices.includes('offline');
  const last = work.before[0];
  const put = (w: Work, typing?: string) => {
    steps.put(w, typing);
    // Finishing and stopping have their own way back: «تراجع» is for what was written.
    if (w.phase !== work.phase) steps.settle('');
  };
  const one = (id: string, change: (c: Canal) => Canal, typing?: string) => {
    put({ ...work, canals: work.canals.map((c) => (c.id === id ? change(c) : c)) }, typing);
  };
  const lines = noteOf(tooth, work);
  const words = lines.join('\n');
  const added = noted === words;
  const ready = left.length === 0 && canals.length > missing(work).length && !waits;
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
      <Notices work={work} reads={reads} notices={notices} onWork={put} />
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
          <Films tooth={Number(tooth)} readOnly={readOnly} marks={marks} onMarks={onMarks} />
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
              disabled={waits}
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
          {BACK[work.phase] ? (
            <Button
              variant="ghost"
              size="lg"
              startIcon="restart"
              onClick={() => {
                put(reopened(work));
              }}
            >
              {BACK[work.phase]}
            </Button>
          ) : null}
          {readOnly ? null : (
            <Button
              variant="ghost"
              size="lg"
              startIcon="restart"
              disabled={steps.undo === undefined}
              onClick={steps.undo}
            >
              {work.phase === 'finished' ? 'تراجع عن آخر كتابة' : 'تراجع'}
            </Button>
          )}
          <span className="text-caption text-text-muted">
            {waits
              ? 'أجب أولًا عن السؤال في أعلى الصفحة.'
              : work.phase !== 'open'
                ? 'يمكنك التراجع حتى توقّع الزيارة.'
                : canals.length === 0
                  ? 'ابدأ بالقنوات. كل ما تكتبه يُحفظ لحظة كتابته.'
                  : left.length > 0
                    ? `بقي ${left.map((c) => (CANALS[c.name] ? latin(c.name) : c.name)).join('، ')}. إن انتهت الجلسة فلا تضغط شيئًا: كل ما كتبته محفوظ.`
                    : missing(work).length > 0
                      ? ready
                        ? 'حُشيت القنوات التي وُجدت.'
                        : 'لم توجد أي قناة. إن لم يمكن إكماله فأوقف العلاج.'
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
          onNoted(words);
        }}
        onClose={() => {
          setShown(undefined);
        }}
      />
    </>
  );
}
