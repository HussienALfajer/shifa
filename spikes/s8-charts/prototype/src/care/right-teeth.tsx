// The right tooth (B-03c 2): each one by its number and in words, with its side, why it goes and its
// last x-ray. They come from the chart; the button at the foot names them again.
import { Badge } from '@shifa/ui';
import { Box } from '../plans/ask.tsx';
import { Line } from '../plans/frame.tsx';
import { filmOf } from '../visit/film.tsx';
import { toothName } from '../words.ts';
import type { OpTooth } from './before.tsx';

export function RightTeeth({ teeth }: { teeth: readonly OpTooth[] }) {
  return (
    <Box title={teeth.length > 1 ? 'تأكد من الأسنان' : 'تأكد من السن'}>
      <ul className="c-rows">
        {teeth.map((t) => (
          <li key={t.n} className="c-held k-tooth">
            <b className="k-number-big">{t.n}</b>
            <div className="b2-what">
              <b>{toothName(t.n)}</b>
              <span>{`سبب القلع: ${t.reason}`}</span>
              <span className="b2-tags">
                <Badge tone="info">
                  {[1, 2, 5, 6].includes(Math.floor(t.n / 10)) ? 'فوق' : 'تحت'}
                </Badge>
                <Badge tone="info">
                  {[1, 4, 5, 8].includes(Math.floor(t.n / 10)) ? 'يمين المريض' : 'يسار المريض'}
                </Badge>
              </span>
            </div>
            {t.film ? (
              <figure className="k-film">
                <img
                  src={filmOf({
                    id: t.n,
                    name: '',
                    kind: 'xray',
                    date: t.film,
                    by: '',
                    teeth: [t.n],
                  })}
                  alt={`صورة شعاعية للسن ${String(t.n)}`}
                />
                <figcaption className="text-caption text-text-muted">{`آخر صورة، ${t.film}`}</figcaption>
              </figure>
            ) : (
              <Badge tone="warning">لا صورة شعاعية لهذا السن</Badge>
            )}
          </li>
        ))}
      </ul>
      <Line icon="info">الأسنان من المخطط، ولا تُكتب هنا. إن كان أحدها خطأ فارجع وصحّح المخطط.</Line>
    </Box>
  );
}
