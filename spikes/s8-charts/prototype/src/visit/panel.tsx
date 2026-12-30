// Recording in the visit: the tooth, what is there, one more word about it, and «تم اليوم».
import { useState } from 'react';
import { BridgeMaker } from '../dental/bridge-maker.tsx';
import { recordOn } from '../dental/done.ts';
import { addBridge, type Chart, has, record, sharesPlace, whyNot } from '../dental/model.ts';
import { Ask, Layers } from '../mouth/tools.tsx';
import { CardHead, ToothCard } from '../mouth/tooth-card.tsx';
import { openCase } from '../plans/frame.tsx';
import { surfaceName } from '../words.ts';
import { type AnyItem, DIAGNOSES, isExtra, nameOf, onSurfaces } from './catalogue.ts';
import { Before, More, type Waiting } from './dialogs.tsx';
import { FlatCard } from './flat-card.tsx';
import { Items } from './items.tsx';
import { type Acts, isFresh, Lines, Records } from './lines.tsx';
import {
  addExtra,
  doneToday,
  type Line,
  linesOf,
  lostLines,
  type Mouth,
  setFact,
  statusOf,
  TODAY,
  takeOff,
  whyNotExtra,
  withChart,
} from './mouth.ts';
import type { Opens, PanelParts } from './parts.ts';
import type { VisitState } from './use-visit.ts';
import { WholeMouth } from './whole-mouth.tsx';

const teethWords = (on: readonly number[]) =>
  `${on.length > 1 ? 'الأسنان' : 'السن'} ${on.join('، ')}`;
const doneWords = (l: Line, date: string | undefined) =>
  `تم ${l.fact?.referred ? 'عند طبيب آخر' : ''} ${date ? `في ${date}` : 'اليوم'}`.replace(
    '  ',
    ' ',
  );
const lineWords = (l: Line) => `${l.name}${l.layer === 'planned' ? ' (مخطط له)' : ''}`;
const endedNote = (lost: readonly Line[]) =>
  lost.length === 0 ? '' : ` وانتهى بذلك: ${[...new Set(lost.map(lineWords))].join('، ')}.`;
/** Caries under a crown and the plan that is now done end as they should; the rest is asked about. */
const mustAsk = (lost: readonly Line[], item: AnyItem) =>
  lost
    .filter((l) => (l.item !== 'caries' || item === 'extracted') && l.item !== item)
    .map((l) => `السن ${String(l.n)}: ${lineWords(l)}`);

/** A milk tooth can also stay where the permanent one never came. */
const canSwap = (chart: Chart, n: number) =>
  chart.dentition === 'mixed'
    ? n > 50 || n % 10 <= 5
    : chart.dentition === 'permanent' &&
      (n > 50 || (n % 10 <= 5 && has(record(chart, n).existing, 'missing')));

export function VisitPanel({
  parts,
  visit,
  opens,
}: {
  parts: PanelParts;
  visit: VisitState;
  opens: Opens;
}) {
  const { teeth, lens, phone, takeTool } = parts;
  const { mouth, readOnly, fact, save, many } = visit;
  const { n, layer } = teeth;
  /** A record that would end others, or a planned extraction that still wants its reason (OD-333). */
  const [wait, setWait] = useState<Waiting | undefined>(undefined);
  const [more, setMore] = useState<Line | undefined>(undefined);
  const { chart } = mouth;

  const put = (m: Mouth, tooth: number, item: AnyItem, reason?: string): Mouth | string => {
    if (item === 'bridge') return m;
    if (isExtra(item))
      return whyNotExtra(m, tooth, layer, item) ?? addExtra(m, tooth, layer, item, fact());
    const no = whyNot(m.chart, tooth, layer, item);
    if (no) return no;
    const next = recordOn(m.chart, tooth, layer, item, teeth.surfaces);
    if (next === m.chart) return 'مسجّل من قبل';
    return withChart(m, next, { ...fact(), ...(reason ? { reason } : {}) });
  };
  /** One record on every chosen tooth, and one step to undo. */
  const start = (item: AnyItem, on: readonly number[]) => {
    const make = (reason?: string) => {
      let next = mouth;
      const refused: string[] = [];
      const done: number[] = [];
      for (const tooth of on) {
        const got = put(next, tooth, item, reason);
        if (typeof got === 'string') refused.push(`السن ${String(tooth)}: ${got}`);
        else {
          next = got;
          done.push(tooth);
        }
      }
      return { next, refused, done };
    };
    const { next, refused, done } = make();
    if (done.length === 0) {
      teeth.say(`لم يُسجَّل شيء. ${refused.join('، ')}.`);
      return;
    }
    const lost = lostLines(mouth, next, done);
    const name = nameOf(item, layer);
    const finish = (reason?: string) => {
      const where = onSurfaces(item)
        ? `، ${teeth.surfaces.map((s) => surfaceName(on[0] ?? 11, s)).join('، ')}`
        : '';
      const plan = layer === 'planned' ? ' (مخطط له)' : '';
      save(make(reason).next);
      teeth.did(
        `سُجّل: ${teethWords(done)}، ${name}${plan}${where}`,
        endedNote(lost) + (refused.length > 0 ? ` لم يُسجَّل على ${refused.join('، ')}.` : ''),
      );
      visit.endMany();
    };
    const reason = item === 'extracted' && layer === 'planned';
    const ends = mustAsk(lost, item);
    if (reason || ends.length > 0)
      setWait({
        title: `${name}: ${teethWords(done)}`,
        action: item === 'extracted' ? (reason ? 'خطّط للقلع' : 'سجّل السن مقلوعًا') : `سجّل ${name}`,
        out: item === 'extracted',
        ends,
        reason,
        finish,
      });
    else finish();
  };
  const take = (item: AnyItem) => {
    if (item === 'bridge') {
      visit.endMany();
      takeTool('bridge');
      return;
    }
    if (many) {
      if (many.length === 0) teeth.say('اضغط الأسنان أولًا، ثم ما فيها.');
      else if (onSurfaces(item)) teeth.say('للنخر والحشوة اختر سنًا واحدًا ثم جهاته.');
      else start(item, many);
      return;
    }
    // A tooth or a surface is still wanted: the way of S8 asks for it.
    if (!isExtra(item) && (n === undefined || onSurfaces(item))) takeTool(item);
    else if (n === undefined) teeth.say(`${nameOf(item, layer)}: اختر السن أولًا.`);
    else start(item, [n]);
  };
  const lines = n === undefined ? [] : linesOf(mouth, n);
  const asked = teeth.asked;
  const acts: Acts = {
    onDone: (l, date) => {
      const got = doneToday(mouth, l, visit.me, date);
      if (typeof got === 'string') {
        teeth.say(`لم يُسجَّل شيء. ${got}.`);
        return;
      }
      const lost = lostLines(mouth, got, [l.n]);
      const finish = () => {
        save(got);
        teeth.did(
          `${doneWords(l, date)}: السن ${String(l.n)}، ${l.name}`,
          endedNote(lost.filter((x) => x.item !== l.item)) +
            (l.fact?.referred ? '' : ' أضف الخدمة إلى الفاتورة من «الملاحظة».'),
        );
      };
      const ends = mustAsk(lost, l.item);
      if (ends.length > 0)
        setWait({
          title: `${doneWords(l, date)}: ${teethWords([l.n])}، ${l.name}`,
          action: 'سجّله منجزًا',
          out: l.item === 'extracted',
          ends,
          reason: false,
          finish,
        });
      else finish();
    },
    onWhen: (l, when) => {
      const change = when === 'today' ? { done: TODAY } : { where: when };
      save(setFact(mouth, l, change));
      teeth.did(
        `السن ${String(l.n)}، ${l.name}: ${statusOf({ ...l, fact: { ...fact(), ...change } })}`,
        when === 'today' ? ' أضف الخدمة إلى الفاتورة من «الملاحظة».' : '',
      );
    },
    onDetail: (l, detail) => {
      save(setFact(mouth, l, { detail }));
      teeth.did(`السن ${String(n)}، ${l.name}: ${detail}`);
    },
    onOff: (l) => {
      if (l.fact && !l.fact.now) {
        setMore(l);
        return;
      }
      const next = takeOff(mouth, l, visit.me);
      if (next === mouth) teeth.say('لم يُحذف شيء. ما فوقه يعتمد عليه، احذفه أولًا.');
      else {
        save(next, true);
        teeth.did(`حُذف من السن ${String(n)}: ${l.name}`);
      }
    },
    onMore: setMore,
  };
  const fresh = lines.filter(isFresh);

  if (teeth.span.length > 1)
    return (
      <>
        <Layers layer={layer} onLayer={teeth.takeLayer} />
        <BridgeMaker
          chart={chart}
          span={teeth.span}
          layer={layer}
          roles={teeth.roles}
          onRole={teeth.setRole}
          onAdd={(units) => {
            teeth.saveBridge(addBridge(chart, layer, units));
          }}
          onCancel={teeth.drop}
        />
      </>
    );
  const head =
    many !== undefined ? (
      <div className="card tooth-card">
        <header>
          <h2>{many.length === 0 ? 'اضغط الأسنان على الرسم' : `الأسنان: ${many.join('، ')}`}</h2>
        </header>
        <p className="quiet">ما تضغطه بعدها يُسجَّل عليها كلها دفعة واحدة، وتراجع واحد يلغيه.</p>
      </div>
    ) : n === undefined ? (
      phone ? null : (
        <WholeMouth visit={visit} teeth={teeth} />
      )
    ) : readOnly ? (
      <div className="card tooth-card">
        <CardHead n={n} />
      </div>
    ) : visit.flat ? (
      <FlatCard parts={parts} mouth={mouth} n={n} />
    ) : (
      <ToothCard
        chart={chart}
        n={n}
        surfaces={teeth.surfaces}
        lens={lens}
        onPick={teeth.pick}
        onPickAll={teeth.pickAll}
        onExplain={null}
      />
    );
  return (
    <>
      {readOnly ? null : (
        <div className="top-row">
          <Layers layer={layer} onLayer={teeth.takeLayer} />
          {phone ? null : (
            <button
              type="button"
              className="pill"
              aria-pressed={many !== undefined}
              onClick={() => {
                if (many) visit.endMany();
                else visit.startMany(n);
                teeth.drop();
                teeth.pickAll([]);
              }}
            >
              عدة أسنان
            </button>
          )}
        </div>
      )}
      {head}
      {n === undefined || many || fresh.length === 0 ? null : (
        <section className="card recorded fresh" aria-label="الخطة وما سُجّل الآن">
          <Records
            n={n}
            lines={fresh}
            readOnly={readOnly}
            begun={mouth.begun?.[n]}
            onCanal={
              mouth.begun?.[n]
                ? (finish) => {
                    openCase(finish ? 'canal-finish-second' : 'canal-second');
                  }
                : undefined
            }
            {...acts}
          />
        </section>
      )}
      {readOnly || (n === undefined && many === undefined && phone) ? null : (
        <Items
          layer={layer}
          phone={phone}
          taken={teeth.bridging ? 'bridge' : asked}
          visit={visit}
          whose={
            (n ?? many?.[0] ?? (chart.dentition === 'primary' ? 51 : 11)) > 50 ? 'child' : 'adult'
          }
          onTake={take}
        />
      )}
      {asked && !readOnly ? (
        <Ask
          item={asked}
          layer={layer}
          n={n}
          surfaces={teeth.surfaces}
          no={n === undefined ? undefined : whyNot(chart, n, layer, asked)}
          aside={[]}
          onConfirm={() => {
            if (onSurfaces(asked) || n === undefined) teeth.confirm();
            else start(asked, [n]);
          }}
          onCancel={teeth.drop}
        />
      ) : null}
      {wait ? (
        <Before
          wait={wait}
          thins={visit.thins}
          onClose={() => {
            setWait(undefined);
          }}
        />
      ) : null}
      {n === undefined || many ? null : (
        <Lines
          key={n}
          n={n}
          opens={opens}
          drafts={visit.drafts}
          onDraft={visit.draft}
          lines={lines}
          mouth={mouth}
          readOnly={readOnly}
          acts={acts}
          onNote={(text) => {
            save({ ...mouth, notes: { ...mouth.notes, [n]: text } });
            teeth.did(`ملاحظة على السن ${String(n)}`);
          }}
          onDiagnosis={(d) => {
            const old = mouth.diagnoses[n] ?? [];
            const next = old.includes(d) ? old.filter((x) => x !== d) : [...old, d];
            save({ ...mouth, diagnoses: { ...mouth.diagnoses, [n]: next } });
            teeth.did(`تشخيص السن ${String(n)}: ${d}${old.includes(d) ? ' (حُذف)' : ''}`);
          }}
          choices={visit.listLive ? DIAGNOSES : []}
          swap={
            !readOnly && canSwap(chart, n)
              ? {
                  words:
                    n > 50
                      ? `بزغ الدائم ${String(sharesPlace(n))} مكانه`
                      : `اللبني ${String(sharesPlace(n))} ما زال هنا`,
                  go: teeth.swap,
                }
              : undefined
          }
        />
      )}
      {more ? (
        <More
          line={more}
          mouth={mouth}
          onClose={() => {
            setMore(undefined);
          }}
          onSave={(next, words) => {
            setMore(undefined);
            if (typeof next === 'string') teeth.say(`لم يُسجَّل شيء. ${next}.`);
            else {
              save(next);
              teeth.did(words);
            }
          }}
          onDone={acts.onDone}
          me={visit.me}
        />
      ) : null}
    </>
  );
}
