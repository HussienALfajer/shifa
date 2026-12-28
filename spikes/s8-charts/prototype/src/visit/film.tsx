// The drawn stand-in for an x-ray or a photo, made from the teeth it shows. No real picture.

import { AttachmentThumb } from '@shifa/ui';
import { isUpper, toothArt } from '../art/tooth.ts';
import { archTeeth, emptyChart } from '../dental/model.ts';
import type { Photo } from './past.ts';

function around(teeth: readonly number[]): number[] {
  const n = teeth[Math.floor(teeth.length / 2)] ?? 11;
  const arch = archTeeth(emptyChart(n > 50 ? 'primary' : 'permanent'), isUpper(n));
  const at = arch.indexOf(n);
  return arch.slice(Math.max(0, Math.min(arch.length - 3, at - 1)), Math.max(3, at + 2));
}
export const filmOf = (p: Photo): string => {
  const teeth = around(p.teeth);
  const ray = p.kind === 'xray';
  let x = 0;
  const drawn = teeth.map((n) => {
    const art = toothArt(n);
    x += art.half;
    const at = x;
    x += art.half + 5;
    const root = ray ? '#9aa5a8' : '#c96f6d';
    const parts = [
      ...(ray ? art.roots.map((d) => `<path d="${d}" fill="${root}"/>`) : []),
      `<path d="${art.crown}" fill="${ray ? '#e4eaea' : '#f7f0de'}" stroke="${ray ? '#fff' : '#a89670'}" stroke-width="2"/>`,
      ray ? `<path d="${art.pulp}" fill="#4d585b"/>` : '',
    ];
    return `<g transform="translate(${String(at)} 0)">${parts.join('')}</g>`;
  });
  const upper = isUpper(teeth[0] ?? 11);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-14 ${String(upper ? -170 : -110)} ${String(x + 24)} 280"><rect x="-14" y="-170" width="${String(x + 24)}" height="340" fill="${ray ? '#23292b' : '#d98784'}"/>${drawn.join('')}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
};
export function Film({ photo, onOpen }: { photo: Photo; onOpen: () => void }) {
  return (
    <AttachmentThumb
      kind="image"
      src={filmOf(photo)}
      type={photo.name}
      title={
        photo.teeth.length === 0
          ? 'بلا رقم سن'
          : `${photo.teeth.length > 1 ? 'الأسنان' : 'السن'} ${photo.teeth.join('، ')}`
      }
      date={photo.date}
      by={photo.by}
      onOpen={onOpen}
    />
  );
}
