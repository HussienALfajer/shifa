// What the solid mouth is given: its records as they are shown now, and how it is looked at.
import { useMemo } from 'react';
import type { Chart } from '../dental/model.ts';
import { faceOf } from '../jaw/lens.ts';
import type { Content, View } from '../jaw/stage.ts';
import { type Exam, keyOf, type SiteKey } from '../perio/model.ts';
import type { VisitParts } from '../visit/parts.ts';
import type { Look } from './explain.tsx';
import { GAP, NO_TEETH } from './props.ts';
import { marks, only, type Shown, treated } from './records.ts';
import type { Story } from './stories.ts';
import type { Room } from './use-page.ts';
import type { Teeth } from './use-teeth.ts';

export function useStage({
  chart,
  exam,
  before,
  deeper,
  skipped,
  shown,
  visit,
  explain,
  look,
  gums,
  n,
  teeth,
  site,
  story,
  lens,
  room,
  dockHeight,
}: {
  chart: Chart;
  exam: Exam;
  before: Exam;
  deeper: readonly SiteKey[];
  skipped: readonly number[];
  shown: Shown;
  visit: VisitParts | undefined;
  explain: boolean;
  look: Look;
  gums: boolean;
  n: number | undefined;
  teeth: Teeth;
  site: (SiteKey & { side: 'buccal' | 'lingual' }) | undefined;
  story: Story | undefined;
  lens: HTMLCanvasElement | null;
  room: Room;
  dockHeight: number;
}): { content: Content; view: View; foot: number } {
  const paint = visit?.paint ?? only;
  const signs = visit?.signs;
  const content = useMemo<Content>(
    () => ({
      // To the patient the mouth is as it is today; the plan is the other picture.
      rec: marks(paint(chart, explain ? 'existing' : shown)),
      ...(signs ? { signs: signs(shown) } : {}),
      after: marks(treated(paint(chart, 'all'))),
      exam,
      old: before,
      worse: new Set(deeper.map(keyOf)),
      skipped,
    }),
    [chart, exam, before, deeper, skipped, shown, explain, paint, signs],
  );
  const face = faceOf(n, teeth.surfaces.at(-1), gums ? (site?.side ?? 'buccal') : undefined);
  const foot = explain && room === 'wide' ? dockHeight + GAP : 0;
  const view = useMemo<View>(
    () => ({
      mode: explain ? 'explain' : 'record',
      gums: explain ? look.pockets && !story : gums,
      // Of several teeth only those of the list are lit.
      chosen: visit?.many ? undefined : n,
      picked: teeth.surfaces,
      also: gums ? NO_TEETH : (visit?.many ?? teeth.span),
      site,
      story,
      clear: explain && !story && look.clear,
      open: story !== undefined && look.open,
      time: look.time,
      lens,
      face,
      foot,
      turn: look.turn,
      zoom: look.zoom,
      spin: look.spin,
    }),
    [
      explain,
      look,
      gums,
      n,
      teeth.surfaces,
      teeth.span,
      visit?.many,
      site,
      story,
      lens,
      face,
      foot,
    ],
  );
  return { content, view, foot };
}
