// The clinic's preview of the patient's mouth, drawn: a press anywhere on a tooth tells it.
import { archOf, startingTeeth } from '@shifa/dental-chart';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { NO_MARKS } from '../src/marks.ts';
import { PatientMouthPicture } from '../src/patient/still-mouth.tsx';

it('draws both jaws, rings the chosen tooth and tells the pressed one', async () => {
  const teeth = [true, false].flatMap((upper) =>
    archOf(startingTeeth('permanent'), upper).map((tooth) => ({
      tooth,
      beside: false,
      dot: tooth === 37 ? ('found' as const) : null,
      has: [],
      plan: [],
      kinds: { plan: 'plan' as const },
      marks: tooth === 36 ? { ...NO_MARKS, gone: 'missing' as const } : NO_MARKS,
    })),
  );
  const onTooth = vi.fn();
  const box = document.createElement('div');
  box.style.width = '350px';
  document.body.append(box);
  const root = createRoot(box);
  root.render(
    <PatientMouthPicture teeth={teeth} chosen={46} right="يمينك" left="يسارك" onTooth={onTooth} />,
  );
  await vi.waitFor(
    () => {
      expect(box.querySelectorAll('.patient-jaw[data-ready]')).toHaveLength(2);
    },
    { timeout: 10_000 },
  );
  expect(box.querySelectorAll('.patient-ring')).toHaveLength(1);
  expect(box.querySelector('[data-kind="gone"]')).not.toBeNull();
  const canvas = box.querySelector('canvas');
  const px = canvas?.getContext('2d')?.getImageData(525, 60, 1, 1).data;
  expect(px?.[3]).toBeGreaterThan(200);
  const mark = box.querySelector('[data-tooth="37"] .patient-mark')?.getBoundingClientRect();
  if (!mark) throw new Error('no mark on 37');
  const [x, y] = [mark.x + mark.width / 2, mark.y + mark.height / 2];
  document
    .elementFromPoint(x, y)
    ?.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: y }));
  expect(onTooth).toHaveBeenCalledWith(37);
  root.unmount();
  box.remove();
});
