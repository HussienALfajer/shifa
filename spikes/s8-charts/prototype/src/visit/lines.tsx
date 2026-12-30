// What is recorded on the chosen tooth: how each record stands, one more word about it, «تم اليوم»,
// and the only way to take one off.
import { useState } from 'react';
import { entries, record, sharesPlace } from '../dental/model.ts';
import { DETAIL, nameOf } from './catalogue.ts';
import { filmOf } from './film.tsx';
import { isTreatment, type Line, type Mouth, statusOf, surfacesWords } from './mouth.ts';
import type { Opens } from './parts.ts';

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
/** A treatment recorded as in the mouth, by the day it was made. */
export type When = 'today' | 'here' | 'else';
export const WHEN: readonly { value: When; name: string }[] = [
  { value: 'today', name: 'اليوم' },
  { value: 'here', name: 'من قبل عندنا' },
  { value: 'else', name: 'من قبل خارج العيادة' },
];
const asksWhen = (l: Line) =>
  l.layer === 'existing' &&
  l.fact?.now === true &&
  isTreatment(l.item) &&
  !l.fact.done &&
  !l.fact.where;

export interface Acts {
  onDone: (l: Line, date?: string) => void;
  /** When and where a treatment found in the mouth was made. */
  onWhen: (l: Line, when: When) => void;
  onDetail: (l: Line, detail: string) => void;
  onOff: (l: Line) => void;
  onMore: (l: Line) => void;
}
/** One row for each record: what it is, how it stands, and what can be done with it. */
export function Records({
  n,
  lines,
  readOnly,
  begun,
  onCanal,
  onDone,
  onWhen,
  onDetail,
  onOff,
  onMore,
}: {
  n: number;
  lines: readonly Line[];
  readOnly: boolean;
  /** B-03b: the canal treatment of this tooth, begun and not finished. */
  begun?: { since: string; by: string; times: string } | undefined;
  /** Opens the page of the canals. */
  onCanal?: ((finish: boolean) => void) | undefined;
} & Acts) {
  return (
    <ul>
      {lines.map((l) => {
        const detail = DETAIL[l.item];
        const said = l.fact?.detail;
        // A begun canal is continued, finished, stopped or closed from its own page alone.
        const going = begun !== undefined && l.layer === 'planned' && l.item === 'rootCanal';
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
                {going
                  ? `بدأ في ${begun.since} ولم يكتمل · ${begun.times} · ${begun.by}`
                  : `${statusOf(l)}${l.fact ? ` · ${l.fact.by}` : ''}`}
              </small>
            </div>
            {readOnly ? null : (
              <div className="does">
                {onCanal && going ? (
                  <button
                    type="button"
                    className="pill go"
                    onClick={() => {
                      onCanal(false);
                    }}
                  >
                    تابع سحب العصب
                  </button>
                ) : null}
                {l.layer === 'planned' ? (
                  <button
                    type="button"
                    className="pill go"
                    onClick={() => {
                      if (going && onCanal) onCanal(true);
                      else onDone(l);
                    }}
                  >
                    {l.fact?.referred ? 'تم عنده' : 'تم اليوم'}
                  </button>
                ) : null}
                {going ? null : (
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
                )}
                {going || (l.fact && !l.fact.now) ? null : (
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
            {!readOnly && asksWhen(l) ? (
              <fieldset className="answers" aria-label={`${l.name}: متى عُمل`}>
                <span>{l.item === 'extracted' ? 'متى قُلع؟' : 'متى عُمل؟'}</span>
                {WHEN.map((w) => (
                  <button
                    key={w.value}
                    type="button"
                    onClick={() => {
                      onWhen(l, w.value);
                    }}
                  >
                    {w.name}
                  </button>
                ))}
              </fieldset>
            ) : null}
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

const ENDED = {
  wrong: 'سُجّل خطأً',
  replaced: 'حلّ محله ما بعده',
  unchosen: 'لم يُختر عند التعارض',
} as const;

export function Lines({
  n,
  lines,
  mouth,
  readOnly,
  choices,
  swap,
  acts,
  drafts,
  onDraft,
  onNote,
  onDiagnosis,
  opens,
}: {
  n: number;
  opens: Opens;
  lines: readonly Line[];
  mouth: Mouth;
  readOnly: boolean;
  /** The diagnosis list, once it is reviewed; until then only free text. */
  choices: readonly string[];
  swap: { words: string; go: () => void } | undefined;
  acts: Acts;
  /** Begun and not saved, by `note:46` and `dx:46`. */
  drafts: Readonly<Record<string, string>>;
  onDraft: (key: string, text: string | undefined) => void;
  onNote: (text: string) => void;
  onDiagnosis: (d: string) => void;
}) {
  const rest = lines.filter((l) => !isFresh(l));
  const [open, setOpen] = useState<'note' | 'diagnosis' | undefined>(
    // What was begun on this tooth is still open when one comes back to it.
    drafts[`note:${String(n)}`] !== undefined
      ? 'note'
      : drafts[`dx:${String(n)}`]
        ? 'diagnosis'
        : undefined,
  );
  const note = mouth.notes[n] ?? '';
  const [noteKey, ownKey] = [`note:${String(n)}`, `dx:${String(n)}`];
  const text = drafts[noteKey] ?? note;
  const own = drafts[ownKey] ?? '';
  const diagnoses = mouth.diagnoses[n] ?? [];
  const ended = mouth.ended.filter((e) => e.n === n);
  const films = mouth.photos.filter((p) => p.teeth.includes(n));
  const other = sharesPlace(n);
  const kept =
    mouth.chart.dentition !== 'primary' && n % 10 <= 5 ? entries(record(mouth.chart, other)) : [];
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
        <p key={`${e.words}${e.kind}${e.why}${e.date}`} className="said wrong">
          <s>{e.words}</s>
          {` ${ENDED[e.kind]}${e.why === '' ? '' : `: ${e.why}`} · ${e.by} · ${e.date}`}
        </p>
      ))}
      {kept.length > 0 ? (
        <p className="quiet">
          {`محفوظ من السن ${n > 50 ? 'الدائم' : 'اللبني'} ${String(other)}: ${kept.map((e) => nameOf(e.item, e.layer)).join('، ')}.`}
        </p>
      ) : null}
      {films.length > 0 ? (
        <div className="films">
          {films.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-label={`${p.name} ${p.date}`}
              onClick={() => {
                opens.onPhoto(p);
              }}
            >
              <img src={filmOf(p)} alt="" />
              <small>{p.date}</small>
            </button>
          ))}
        </div>
      ) : null}
      <div className="acts">
        <button
          type="button"
          className="pill"
          onClick={() => {
            opens.onHistory(n);
          }}
        >
          تاريخ السن
        </button>
        {readOnly ? null : (
          <button
            type="button"
            className="pill"
            onClick={() => {
              opens.onAddPhoto(n);
            }}
          >
            أضف صورة
          </button>
        )}
      </div>
      {readOnly ? null : (
        <div className="acts">
          {(['diagnosis', 'note'] as const).map((k) => (
            <button
              key={k}
              type="button"
              className="pill"
              aria-expanded={open === k}
              onClick={() => {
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
              onDraft(noteKey, e.target.value === note ? undefined : e.target.value);
            }}
          />
          <div className="acts">
            <button
              type="button"
              className="pill go"
              disabled={text.trim() === note}
              onClick={() => {
                onNote(text.trim());
                onDraft(noteKey, undefined);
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
                onDraft(ownKey, e.target.value === '' ? undefined : e.target.value);
              }}
            />
            <button
              type="button"
              className="pill"
              disabled={own.trim() === ''}
              onClick={() => {
                onDiagnosis(own.trim());
                onDraft(ownKey, undefined);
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
