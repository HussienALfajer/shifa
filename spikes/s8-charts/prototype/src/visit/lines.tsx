// What is recorded on the chosen tooth: how each record stands, one more word about it, «تم اليوم»,
// and the only way to take one off.
import { useState } from 'react';
import { entries, record, sharesPlace } from '../dental/model.ts';
import { DETAIL, nameOf } from './catalogue.ts';
import { type Line, type Mouth, statusOf, surfacesWords } from './mouth.ts';

const toneOf = (l: Line) => {
  if (l.layer === 'planned') return l.item === 'extracted' ? 'out' : 'planned';
  const own: Partial<Record<Line['item'], string>> = {
    filling: 'fill',
    veneer: 'fill',
    sealant: 'fill',
    rootCanal: 'canal',
    pulpotomy: 'canal',
    post: 'canal',
    steel: 'crown',
    bridge: 'crown',
    keeper: 'crown',
    varnish: 'fill',
  };
  return (
    own[l.item] ??
    (['caries', 'crown', 'implant', 'extracted', 'missing'].includes(l.item) ? l.item : 'caries')
  );
};
export const NOTE_MAX = 300;

export interface Acts {
  onDone: (l: Line) => void;
  onDetail: (l: Line, detail: string) => void;
  onOff: (l: Line) => void;
  onMore: (l: Line) => void;
}
/** One row for each record: what it is, how it stands, and what can be done with it. */
export function Records({
  n,
  lines,
  readOnly,
  onDone,
  onDetail,
  onOff,
  onMore,
}: { n: number; lines: readonly Line[]; readOnly: boolean } & Acts) {
  return (
    <ul>
      {lines.map((l) => {
        const detail = DETAIL[l.item];
        const said = l.fact?.detail;
        return (
          <li key={l.key} data-tone={toneOf(l)} className="record">
            <div className="what">
              <b>{l.name}</b>
              <span>
                {[
                  surfacesWords(n, l.surfaces),
                  l.teeth?.join(' – ') ?? '',
                  said ? (detail ? `${detail.ask}: ${said}` : said) : '',
                  l.fact?.reason ? `السبب: ${l.fact.reason}` : '',
                ]
                  .filter((w) => w !== '')
                  .join(' · ')}
              </span>
              <small>
                {statusOf(l)}
                {l.fact ? ` · ${l.fact.by}` : ''}
              </small>
            </div>
            {readOnly ? null : (
              <div className="does">
                {l.layer === 'planned' ? (
                  <button
                    type="button"
                    className="pill go"
                    onClick={() => {
                      onDone(l);
                    }}
                  >
                    تم اليوم
                  </button>
                ) : null}
                <button
                  type="button"
                  className="round"
                  aria-label={`المزيد عن ${l.name}`}
                  onClick={() => {
                    onMore(l);
                  }}
                >
                  ⋯
                </button>
                {l.fact && !l.fact.now ? null : (
                  <button
                    type="button"
                    className="round"
                    aria-label={`حذف ${l.name}`}
                    onClick={() => {
                      onOff(l);
                    }}
                  >
                    ×
                  </button>
                )}
              </div>
            )}
            {!readOnly && detail && !said && l.fact?.now ? (
              <fieldset className="answers" aria-label={`${l.name}: ${detail.ask}`}>
                <span>{`${detail.ask}؟`}</span>
                {detail.answers.map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => {
                      onDetail(l, a);
                    }}
                  >
                    {a}
                  </button>
                ))}
              </fieldset>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
/** What is still to do, and what was recorded just now, stands right under the tooth. */
export const isFresh = (l: Line) => l.layer === 'planned' || l.fact?.now === true;

export function Lines({
  n,
  lines,
  mouth,
  readOnly,
  choices,
  swap,
  acts,
  onNote,
  onDiagnosis,
}: {
  n: number;
  lines: readonly Line[];
  mouth: Mouth;
  readOnly: boolean;
  /** The diagnosis list, once it is reviewed; until then only free text. */
  choices: readonly string[];
  swap: { words: string; go: () => void } | undefined;
  acts: Acts;
  onNote: (text: string) => void;
  onDiagnosis: (d: string) => void;
}) {
  const rest = lines.filter((l) => !isFresh(l));
  const [open, setOpen] = useState<'note' | 'diagnosis' | undefined>(undefined);
  const note = mouth.notes[n] ?? '';
  const [text, setText] = useState(note);
  const [own, setOwn] = useState('');
  const diagnoses = mouth.diagnoses[n] ?? [];
  const ended = mouth.ended.filter((e) => e.n === n);
  const other = sharesPlace(n);
  const kept = mouth.chart.dentition === 'mixed' ? entries(record(mouth.chart, other)) : [];
  return (
    <section className="card recorded" aria-label={`المسجّل على السن ${String(n)}`}>
      {rest.length > 0 ? <Records n={n} lines={rest} readOnly={readOnly} {...acts} /> : null}
      {lines.length === 0 ? <p className="quiet">لا شيء مسجّل على هذا السن</p> : null}
      {diagnoses.length > 0 ? (
        <p className="said">
          <b>التشخيص: </b>
          {diagnoses.join('، ')}
        </p>
      ) : null}
      {note ? (
        <p className="said">
          <b>ملاحظة: </b>
          {note}
        </p>
      ) : null}
      {ended.map((e) => (
        <p key={e.words + e.why} className="said wrong">
          <s>{e.words}</s>
          {` سُجّل خطأً: ${e.why} · ${e.by} · ${e.date}`}
        </p>
      ))}
      {kept.length > 0 ? (
        <p className="quiet">
          {`محفوظ من السن ${n > 50 ? 'الدائم' : 'اللبني'} ${String(other)}: ${kept.map((e) => nameOf(e.item, e.layer)).join('، ')}.`}
        </p>
      ) : null}
      {readOnly ? null : (
        <div className="acts">
          {(['diagnosis', 'note'] as const).map((k) => (
            <button
              key={k}
              type="button"
              className="pill"
              aria-expanded={open === k}
              onClick={() => {
                setText(note);
                setOpen(open === k ? undefined : k);
              }}
            >
              {k === 'note' ? (note ? 'عدّل الملاحظة' : 'أضف ملاحظة') : 'التشخيص'}
            </button>
          ))}
          {swap ? (
            <button type="button" className="pill" onClick={swap.go}>
              {swap.words}
            </button>
          ) : null}
        </div>
      )}
      {open === 'note' ? (
        <div className="write">
          <textarea
            aria-label={`ملاحظة على السن ${String(n)}`}
            rows={2}
            maxLength={NOTE_MAX}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
            }}
          />
          <div className="acts">
            <button
              type="button"
              className="pill go"
              disabled={text.trim() === note}
              onClick={() => {
                onNote(text.trim());
                setOpen(undefined);
              }}
            >
              احفظ الملاحظة
            </button>
            <small>{`${String(text.length)} من ${String(NOTE_MAX)}`}</small>
          </div>
        </div>
      ) : null}
      {open === 'diagnosis' ? (
        <div className="write">
          {choices.length > 0 ? (
            <fieldset className="answers" aria-label="التشخيص">
              {choices.map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={diagnoses.includes(d)}
                  onClick={() => {
                    onDiagnosis(d);
                  }}
                >
                  {d}
                </button>
              ))}
            </fieldset>
          ) : (
            <p className="quiet">قائمة التشخيصات لم يراجعها طبيب بعد، فاكتب التشخيص بكلماتك.</p>
          )}
          <div className="acts">
            <input
              aria-label="تشخيص آخر"
              placeholder="اكتب تشخيصًا آخر"
              value={own}
              onChange={(e) => {
                setOwn(e.target.value);
              }}
            />
            <button
              type="button"
              className="pill"
              disabled={own.trim() === ''}
              onClick={() => {
                onDiagnosis(own.trim());
                setOwn('');
              }}
            >
              أضف
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
