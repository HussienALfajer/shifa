// Recording on teeth: the tooth, then its surfaces, then what is there. Nothing stays in the hand
// after a record, and only × takes one away.
import { useState } from 'react';
import { isUpper, type Surface } from '../art/tooth.ts';
import {
  addSurfaces,
  allTeeth,
  archTeeth,
  type Bridge,
  type Chart,
  clearTooth,
  type Entry,
  has,
  isGone,
  type Layer,
  pushedAside,
  record,
  removeBridge,
  type SurfaceItem,
  sideEffect,
  swapMilk,
  toggleSurfaces,
  toggleWhole,
  type UnitRole,
  type Whole,
  whyNot,
} from '../dental/model.ts';
import { ITEM_NAME, surfaceName } from '../words.ts';
import { type Item, onSurface, type Tool, toolName } from './tools.tsx';

const EFFECT = {
  lost: ' أُزيل معه ما كان مسجّلًا على السن، وزر «تراجع» يعيده.',
  restored: ' وعاد ما كان مسجّلًا على السن من قبل.',
} as const;

export function useTeeth(
  chart: Chart,
  /** `at`: the layer something was recorded on. */
  onChart: (next: Chart, at?: Layer) => void,
) {
  const [chosen, setChosen] = useState<number | undefined>(undefined);
  /** The surfaces of the chosen tooth the next record goes on. */
  const [picked, setPicked] = useState<readonly Surface[]>([]);
  const [layer, setLayer] = useState<Layer>('existing');
  /** Taken, but not recorded yet: a tooth or a surface is missing, or it would take records away. */
  const [asked, setAsked] = useState<Item | undefined>(undefined);
  const [bridging, setBridging] = useState(false);
  /** The neighbouring teeth a new bridge would stand on. */
  const [span, setSpan] = useState<readonly number[]>([]);
  const [roles, setRoles] = useState<Readonly<Record<number, UnitRole>>>({});
  const [said, setSaid] = useState('');
  /** What each step was, so that an undo can say it. */
  const [steps, setSteps] = useState<readonly { n: number | undefined; words: string }[]>([]);

  const here = allTeeth(chart);
  const n = chosen !== undefined && here.includes(chosen) ? chosen : undefined;
  const surfaces = n === undefined || isGone(record(chart, n)) ? [] : picked;
  const choose = (next: number | undefined) => {
    if (next !== undefined && next === n) return;
    setChosen(next);
    setPicked([]);
    // What was asked for one tooth is never carried over to another.
    if (n !== undefined) setAsked(undefined);
    setSaid(
      n !== undefined && surfaces.length > 0
        ? `لم يُسجَّل شيء على جهات السن ${String(n)} التي كانت مختارة.`
        : '',
    );
  };
  /** `teeth`: where a record may have been pushed aside by the press, which is then told. */
  const save = (next: Chart, words: string, teeth: readonly number[], at?: Layer) => {
    if (next === chart) return;
    const effect = sideEffect(chart, next, teeth);
    setSaid(`${words}.${effect ? EFFECT[effect] : ''}`);
    setSteps([...steps, { n, words }]);
    onChart(next, at);
  };
  const dropBridge = () => {
    setBridging(false);
    setSpan([]);
    setRoles({});
  };
  const refuse = (why: string) => {
    setAsked(undefined);
    setSaid(`لم يُسجَّل شيء. ${why}.`);
  };

  /** Two presses, one at each end, choose the teeth of a bridge. */
  const pressBridge = (tooth: number) => {
    const [first] = span;
    if (first === undefined || span.length > 1 || isUpper(first) !== isUpper(tooth)) {
      setRoles({});
      setSpan([tooth]);
      setSaid('اضغط الآن آخر سن في الجسر.');
      return;
    }
    const arch = archTeeth(chart, isUpper(first));
    const [a, b] = [arch.indexOf(first), arch.indexOf(tooth)].toSorted((x, y) => x - y);
    setSpan(arch.slice(a, (b ?? 0) + 1));
    setSaid('راجع الدعامات والدمى ثم سجّل الجسر.');
  };
  /** One record, however many surfaces it is on; the tool is out of the hand afterwards. */
  const commit = (tooth: number, item: Item) => {
    const no = whyNot(chart, tooth, layer, item);
    if (no) {
      refuse(no);
      return;
    }
    const plan = layer === 'planned' ? ' (مخطط له)' : '';
    const on = onSurface(item) ? `، ${surfaces.map((s) => surfaceName(tooth, s)).join('، ')}` : '';
    const words = `السن ${String(tooth)}، ${toolName(item, layer)}${plan}${on}`;
    const next = onSurface(item)
      ? addSurfaces(chart, tooth, layer, surfaces, item)
      : has(record(chart, tooth)[layer], item)
        ? chart
        : toggleWhole(chart, tooth, layer, item);
    setAsked(undefined);
    setPicked([]);
    if (next === chart) setSaid(`${words}: مسجّل من قبل. للحذف اضغط ×.`);
    else save(next, `سُجّل: ${words}`, [tooth], layer);
  };
  /** Sides are toggled: each stays chosen until the record is made. */
  const pick = (s: Surface) => {
    if (n === undefined || isGone(record(chart, n))) return;
    setPicked(surfaces.includes(s) ? surfaces.filter((x) => x !== s) : [...surfaces, s]);
    setSaid('');
  };

  return {
    n,
    surfaces,
    layer,
    asked,
    bridging,
    span,
    roles,
    said,
    say: setSaid,
    choose,
    dropBridge,
    pick,
    pickAll: (all: readonly Surface[]) => {
      setPicked(all);
      setSaid('');
    },
    /** A press on a tooth of the mouth: first the tooth, then its surfaces. */
    press: (tooth: number, s: Surface | undefined) => {
      if (bridging) {
        choose(tooth);
        pressBridge(tooth);
      } else if (tooth === n && s) pick(s);
      else choose(tooth);
    },
    take: (t: Tool) => {
      if (t === 'bridge') {
        const on = !bridging;
        dropBridge();
        setAsked(undefined);
        setBridging(on);
        setPicked([]);
        setSaid(on ? 'جسر: اضغط أول سن فيه، ثم آخر سن. يجب أن يكون بينهما سن مفقود أو مقلوع.' : '');
        return;
      }
      dropBridge();
      const name = toolName(t, layer);
      if (n === undefined) {
        setAsked(asked === t ? undefined : t);
        setSaid(asked === t ? '' : `${name}: اضغط السن الآن.`);
        return;
      }
      const no = whyNot(chart, n, layer, t);
      if (no) refuse(no);
      else if (onSurface(t) && surfaces.length === 0) {
        setAsked(t);
        setSaid(`${name}: اختر جهة أو أكثر من السن ${String(n)}.`);
      } else if (!onSurface(t) && pushedAside(chart, n, layer, t).length > 0) {
        setAsked(t);
        setSaid('');
      } else commit(n, t);
    },
    /** What was asked for is recorded after all. */
    confirm: () => {
      if (n !== undefined && asked) commit(n, asked);
    },
    /** Says what was undone and shows its tooth. */
    undone: () => {
      const step = steps.at(-1);
      setSteps(steps.slice(0, -1));
      setAsked(undefined);
      dropBridge();
      setPicked([]);
      if (step) setChosen(step.n);
      setSaid(step ? `أُلغي ما يلي: ${step.words.replace('سُجّل: ', '')}.` : 'أُلغي آخر تسجيل.');
    },
    /** Nothing is left in the hand. */
    drop: () => {
      setAsked(undefined);
      dropBridge();
      setSaid('');
    },
    takeLayer: (l: Layer) => {
      setLayer(l);
      setAsked(undefined);
      dropBridge();
      setSaid('');
    },
    setRole: (tooth: number, role: UnitRole) => {
      setRoles({ ...roles, [tooth]: role });
    },
    saveBridge: (next: Chart) => {
      save(next, `سُجّل الجسر ${span.join(' – ')}`, [], layer);
      dropBridge();
    },
    /** The whole line, or one of its surfaces. */
    remove: (e: Entry, only?: Surface) => {
      if (n === undefined) return;
      const off = only ? [only] : e.surfaces;
      const next =
        off.length > 0
          ? toggleSurfaces(chart, n, e.layer, off, e.item as SurfaceItem)
          : toggleWhole(chart, n, e.layer, e.item as Whole);
      if (next === chart) {
        const why = off.length > 0 ? undefined : whyNot(chart, n, e.layer, e.item);
        setSaid(`لم يُحذف شيء. ${why ?? ''}`);
        return;
      }
      const where = only ? `، ${surfaceName(n, only)}` : '';
      save(next, `حُذف من السن ${String(n)}: ${ITEM_NAME[e.item]}${where}`, [n]);
    },
    removeBridge: (b: Bridge) => {
      save(removeBridge(chart, b.id), 'حُذف الجسر كله', []);
    },
    clear: () => {
      if (n !== undefined) save(clearTooth(chart, n), `مُسح كل ما على السن ${String(n)}`, []);
    },
    swap: () => {
      if (n === undefined) return;
      const next = swapMilk(chart, n);
      // A milk tooth and the permanent one share a place: the choice follows the place.
      const now = n > 50 ? n - 40 : n + 40;
      save(next, `مكان السن ${String(n)} الآن السن ${String(now)}`, []);
      setChosen(now);
      setPicked([]);
    },
  };
}
export type Teeth = ReturnType<typeof useTeeth>;
