// The works of the drawings, and a tooth with what is planned on it.
import { Badge, Button } from '@shifa/ui';
import type { ReactNode } from 'react';
import { TODAY } from '../care/model.ts';
import { type Op, sideOf } from '../care/op.ts';
import { Box } from '../plans/ask.tsx';
import { toothName } from '../words.ts';
import type { Chosen } from './other-surgery.tsx';
import { going, type Surgery, title } from './surgery-model.ts';

export const CANAL: Op = {
  kind: 'canal',
  done: false,
  tooth: '46',
  name: 'معالجة لبّية لرحى',
  place: 'الرحى الأولى السفلية اليمنى · التشخيص: التهاب لب غير ردود',
  charge: '60 دولارًا',
  consent: 'signed',
  signed: '20/12/2026',
};
export const PULLS: Op = {
  kind: 'pull',
  done: false,
  tooth: '38',
  name: 'قلع جراحي',
  place: 'الرحى الثالثة السفلية اليسرى (ضرس العقل)',
  charge: '900 ل.ت',
  consent: 'signed',
  signed: '03/01/2027',
  each: 900,
  teeth: [
    { n: 38, reason: 'انطمار', film: '20/12/2026' },
    { n: 48, reason: 'التهاب متكرر حوله', unsigned: true, also: true },
  ],
};
/** The operation opened from one planned tooth: that one first and ticked, the others beside it. */
export const pullOf = (n: number, left: readonly number[], done = false): Op => {
  const all = (PULLS.teeth ?? []).filter((t) => left.includes(t.n));
  const teeth = all
    .map((t) => ({ ...t, also: t.n !== n }))
    .toSorted((a, b) => Number(b.n === n) - Number(a.n === n));
  return {
    ...PULLS,
    done,
    tooth: String(n),
    place: n === 48 ? 'الرحى الثالثة السفلية اليمنى (ضرس العقل)' : PULLS.place,
    teeth,
  };
};
export const other = (c: Chosen): Op => ({
  kind: 'pull',
  done: false,
  tooth: '',
  name: c.name,
  place: c.place,
  charge: c.price ?? '',
  consent: 'none',
  signed: '',
  words: `${c.name}، ${c.place}`,
  ...(c.tooth ? { teeth: [{ n: c.tooth, reason: c.name, film: '20/12/2026' }] } : {}),
});

export function ToothRow({
  title,
  place,
  name,
  badge,
  tone,
  children,
}: {
  title: string;
  place: string;
  name: string;
  badge: string;
  tone: 'info' | 'success' | 'warning' | 'neutral';
  children: ReactNode;
}) {
  return (
    <Box title={title}>
      <p className="text-caption text-text-muted">{place}</p>
      <div className="b2-row">
        <div className="b2-what">
          <b>{name}</b>
          <span className="b2-tags">
            <Badge tone={tone}>{badge}</Badge>
          </span>
        </div>
        <div className="v-acts">{children}</div>
      </div>
    </Box>
  );
}

export const signedFor = (op: Op, teeth: readonly number[]): Op => ({
  ...op,
  consent: 'signed',
  signed: TODAY,
  ...(op.teeth
    ? {
        teeth: op.teeth.map(({ unsigned, ...t }) =>
          unsigned && !teeth.includes(t.n) ? { ...t, unsigned } : t,
        ),
      }
    : {}),
});

export function Back({ onBack }: { onBack: () => void }) {
  return (
    <Button variant="ghost" startIcon="restart" onClick={onBack}>
      تراجع
    </Button>
  );
}
/** The operation a tooth belongs to now: not one that left it in its place. */
export const cutOf = (cuts: readonly Surgery[], n: number) =>
  cuts.findLastIndex(
    (s) => s.teeth.some((t) => t.n === n) && (!s.done || going(s).some((t) => t.n === n)),
  );
/** Each planned extraction with its own state, then every other surgery with its note. */
export function CutRows({
  cuts,
  acts,
  onStart,
  onOpen,
  onUndo,
}: {
  cuts: readonly Surgery[];
  acts: boolean;
  onStart: (n: number, done: boolean) => void;
  onOpen: (i: number) => void;
  onUndo: (i: number) => void;
}) {
  const teeth = [...new Set([38, 48, ...cuts.flatMap((s) => s.teeth.map((t) => t.n))])];
  return (
    <>
      {teeth.map((n) => {
        const i = cutOf(cuts, n);
        const s = cuts[i];
        const done = s?.done === true;
        return (
          <ToothRow
            key={n}
            title={`السن ${String(n)}، ${sideOf(n).join(' ')}`}
            place={toothName(n)}
            name={done ? 'مقلوع' : 'قلع جراحي'}
            badge={done ? `قُلع ${TODAY}` : s ? 'الملاحظة مفتوحة، والسن لم يُعلَّم مقلوعًا' : 'مخطط له'}
            tone={done ? 'success' : s ? 'warning' : 'info'}
          >
            {s ? (
              <>
                <Button
                  onClick={() => {
                    onOpen(i);
                  }}
                >
                  افتح ملاحظة القلع
                </Button>
                {done && acts ? (
                  <Back
                    onBack={() => {
                      onUndo(i);
                    }}
                  />
                ) : null}
              </>
            ) : acts ? (
              <>
                <Button
                  variant="primary"
                  onClick={() => {
                    onStart(n, false);
                  }}
                >
                  ابدأ القلع
                </Button>
                <Button
                  startIcon="check"
                  onClick={() => {
                    onStart(n, true);
                  }}
                >
                  تم اليوم
                </Button>
              </>
            ) : null}
          </ToothRow>
        );
      })}
      {cuts.map((s, i) =>
        s.other ? (
          <ToothRow
            key={`${s.other.name}-${String(i)}`}
            title={title(s)}
            place="جراحة أخرى، بملاحظتها"
            name={s.other.name}
            badge={s.done ? `أُنجز ${TODAY}` : 'الملاحظة مفتوحة، ولم يُسجَّل أنه تم'}
            tone={s.done ? 'success' : 'warning'}
          >
            <Button
              onClick={() => {
                onOpen(i);
              }}
            >
              افتح الملاحظة
            </Button>
          </ToothRow>
        ) : null,
      )}
    </>
  );
}
