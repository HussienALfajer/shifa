// The right tooth (B-03c 2): each one by its number and in words, with its side, why it goes and its
// last x-ray. They come from the chart; the button at the foot names them again. Where more than one
// extraction is planned, the dentist ticks those of this operation.
import { Badge, Checkbox } from '@shifa/ui';
import { Box } from '../plans/ask.tsx';
import { Line } from '../plans/frame.tsx';
import { filmOf } from '../visit/film.tsx';
import { toothName } from '../words.ts';
import { type OpTooth, sideOf } from './op.ts';

export function RightTeeth({
  teeth,
  off,
  pulls,
  onOff,
}: {
  teeth: readonly OpTooth[];
  /** Planned, and not part of this operation. */
  off: readonly number[];
  /** Extractions; else another surgery on a tooth. */
  pulls: boolean;
  onOff: (off: readonly number[]) => void;
}) {
  const many = teeth.length > 1;
  const on = teeth.length - off.length;
  return (
    <Box title={on > 1 ? 'تأكد من الأسنان' : 'تأكد من السن'}>
      <ul className="c-rows">
        {teeth.map((t) => {
          const out = off.includes(t.n);
          return (
            <li key={t.n} className="c-held k-tooth" data-off={out}>
              <b className="k-number-big">{t.n}</b>
              <div className="b2-what">
                <b>{toothName(t.n)}</b>
                <span>{pulls ? `سبب القلع: ${t.reason}` : t.reason}</span>
                <span className="b2-tags">
                  <Badge tone="info">{sideOf(t.n)[0]}</Badge>
                  <Badge tone="info">{`${sideOf(t.n)[1]} المريض`}</Badge>
                  {t.unsigned ? <Badge tone="warning">دون موافقة موقّعة</Badge> : null}
                </span>
                {many ? (
                  <Checkbox
                    checked={!out}
                    disabled={!out && on === 1}
                    onCheckedChange={(yes) => {
                      onOff(yes ? off.filter((n) => n !== t.n) : [...off, t.n]);
                    }}
                  >
                    {`السن ${String(t.n)} في هذه العملية`}
                  </Checkbox>
                ) : null}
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
          );
        })}
      </ul>
      <Line icon="info">
        {`${many ? 'هذه كل الأسنان المخطط لقلعها. ما لا تختاره يبقى مخططًا له. ' : ''}الأسنان من المخطط، ولا تُكتب هنا. إن كان أحدها خطأ فارجع وصحّح المخطط.`}
      </Line>
    </Box>
  );
}
