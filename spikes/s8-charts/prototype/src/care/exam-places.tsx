// A section of the examination made of places: each is well, has a finding, or was not looked at.
import {
  AttachmentThumb,
  Badge,
  Button,
  DatePicker,
  DecimalField,
  Textarea,
  ToggleChip,
} from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import { Line } from '../plans/frame.tsx';
import { filmOf } from '../visit/film.tsx';
import {
  type Exam,
  type Found,
  foundWords,
  LAST,
  LAST_DAY,
  NEW,
  type PartId,
  type Place,
  progress,
} from './exam-model.ts';
import { TODAY } from './model.ts';

const QUICK = ['تقرّح', 'كتلة', 'بقعة بيضاء', 'بقعة حمراء', 'تورم'];
const LATER = [
  ['بعد أسبوعين', '19/01/2027'],
  ['بعد شهر', '05/02/2027'],
] as const;
const iso = (d: string) => (d ? d.split('/').reverse().join('-') : null);

export function Section({
  id,
  name,
  exam,
  readOnly,
  mark,
  children,
}: {
  id: PartId;
  name: string;
  exam: Exam;
  readOnly: boolean;
  /** In place of how far it is. */
  mark?: string;
  children: ReactNode;
}) {
  const { done, of } = progress(exam, id);
  return (
    <section
      id={`p-${id}`}
      className="c-group border-border-default bg-bg-surface"
      aria-label={name}
    >
      <div className="b2-between">
        <h2>{name}</h2>
        <Badge tone={done === of ? 'success' : 'neutral'}>
          {mark ??
            (done === 0 ? 'لم يُفحص' : done === of ? 'اكتمل' : `${String(done)} من ${String(of)}`)}
        </Badge>
      </div>
      {readOnly && done === 0 ? (
        <p className="text-caption text-text-muted">لم يُفحص شيء هنا في هذه الزيارة.</p>
      ) : (
        children
      )}
    </section>
  );
}
/** Answers the rest in one press, and says first what it will write. */
export function RestWell({
  names,
  label = 'الباقي سليم',
  onPress,
}: {
  names: readonly string[];
  label?: string;
  onPress: () => void;
}) {
  if (names.length === 0) return null;
  return (
    <div className="c-rest border-border-default">
      <Button startIcon="check" onClick={onPress}>
        {`${label} (${String(names.length)})`}
      </Button>
      <span className="text-caption text-text-muted">{`يُكتب على: ${names.join('، ')}.`}</span>
    </div>
  );
}

function Finding({ p, f, onF }: { p: Place; f: Found; onF: (f: Found) => void }) {
  const [other, setOther] = useState(f.again !== '' && !LATER.some(([, d]) => d === f.again));
  return (
    <div className="c-more bg-bg-surface-raised">
      <div role="group" aria-label={`أين على ${p.name}؟`} className="c-field">
        <span className="text-caption text-text-muted">أين؟</span>
        <div className="c-says">
          {p.sides.map((s) => (
            <ToggleChip
              key={s}
              pressed={f.side === s}
              onClick={() => {
                onF({ ...f, side: f.side === s ? '' : s });
              }}
            >
              {s}
            </ToggleChip>
          ))}
        </div>
      </div>
      <div className="c-long c-field">
        <Textarea
          label="ماذا رأيت؟"
          rows={2}
          maxLength={300}
          value={f.text}
          onValueChange={(text) => {
            onF({ ...f, text });
          }}
        />
        <div className="c-says" role="group" aria-label="كلمات جاهزة">
          {QUICK.map((w) => (
            <ToggleChip
              key={w}
              icon="plus"
              onClick={() => {
                onF({ ...f, text: f.text ? `${f.text}، ${w}` : w });
              }}
            >
              {w}
            </ToggleChip>
          ))}
        </div>
      </div>
      <div className="c-short">
        <DecimalField
          label="القياس"
          unit="مم"
          scale={0}
          min="1"
          max="99"
          value={f.mm}
          onValueChange={(mm) => {
            onF({ ...f, mm });
          }}
        />
      </div>
      <div className="c-field">
        <span className="text-caption text-text-muted">صورة</span>
        <Button
          startIcon={f.photo ? 'check' : 'upload'}
          onClick={() => {
            onF({ ...f, photo: !f.photo });
          }}
        >
          {f.photo ? 'أُضيفت إلى صور الزيارة' : 'صوّر أو اختر'}
        </Button>
      </div>
      <div role="group" aria-label="تحتاج مراجعة؟" className="c-field c-long">
        <span className="text-caption text-text-muted">تحتاج مراجعة؟</span>
        <div className="c-says">
          <ToggleChip
            pressed={f.again === '' && !other}
            onClick={() => {
              setOther(false);
              onF({ ...f, again: '' });
            }}
          >
            لا
          </ToggleChip>
          {LATER.map(([w, d]) => (
            <ToggleChip
              key={d}
              pressed={f.again === d && !other}
              onClick={() => {
                setOther(false);
                onF({ ...f, again: d });
              }}
            >
              {w}
            </ToggleChip>
          ))}
          <ToggleChip
            pressed={other}
            onClick={() => {
              setOther(true);
            }}
          >
            يوم آخر
          </ToggleChip>
        </div>
        {other ? (
          <div className="c-short">
            <DatePicker
              label="يوم المراجعة"
              value={iso(f.again)}
              min="2027-01-06"
              onValueChange={(v) => {
                onF({ ...f, again: (v ?? '').split('-').reverse().join('/') });
              }}
            />
          </div>
        ) : null}
        {f.again ? (
          <Line icon="calendar">
            {`يبقى على ملف المريض «تنتظر مراجعة» من ${f.again} حتى يجيب عنه فحص.`}
          </Line>
        ) : null}
      </div>
    </div>
  );
}

export function PlaceRows({
  part,
  name,
  places,
  exam,
  beside,
  readOnly,
  onExam,
}: {
  part: PartId;
  name: string;
  places: readonly Place[];
  exam: Exam;
  /** The last examination is shown beside this one. */
  beside: boolean;
  readOnly: boolean;
  onExam: (e: Exam) => void;
}) {
  const put = (id: string, look: Exam['looks'][string] | undefined) => {
    const looks = { ...exam.looks };
    if (look) looks[id] = look;
    else Reflect.deleteProperty(looks, id);
    onExam({ ...exam, looks });
  };
  const rest = places.filter((p) => !exam.looks[p.id]);
  return (
    <Section id={part} name={name} exam={exam} readOnly={readOnly}>
      <ul className="c-rows">
        {places.map((p) => {
          const look = exam.looks[p.id];
          const was = beside ? LAST.looks[p.id] : undefined;
          const found = look?.s === 'found' ? look.f : undefined;
          return (
            <li key={p.id} className="c-row" data-open={look === undefined}>
              <div className="c-ask">
                <div className="c-name">
                  <b>{p.name}</b>
                  {was ? (
                    <span className="text-caption text-text-muted">
                      {`${LAST_DAY}: ${was.s === 'well' ? 'سليم' : foundWords(p.id, was.f)}`}
                    </span>
                  ) : null}
                </div>
                {readOnly ? (
                  <span className="b2-tags">
                    {found ? (
                      <Badge tone="warning">مشاهدة</Badge>
                    ) : look ? (
                      <Badge tone="success">سليم</Badge>
                    ) : (
                      <Badge tone="outline">لم يُفحص</Badge>
                    )}
                  </span>
                ) : (
                  <div role="group" aria-label={p.name} className="c-says">
                    {look ? null : <Badge tone="outline">لم يُفحص</Badge>}
                    <ToggleChip
                      pressed={look?.s === 'well'}
                      onClick={() => {
                        put(p.id, look?.s === 'well' ? undefined : { s: 'well' });
                      }}
                    >
                      سليم
                    </ToggleChip>
                    <ToggleChip
                      pressed={found !== undefined}
                      onClick={() => {
                        put(p.id, found ? undefined : { s: 'found', f: NEW });
                      }}
                    >
                      فيه مشاهدة
                    </ToggleChip>
                  </div>
                )}
              </div>
              {found && !readOnly ? (
                <Finding
                  p={p}
                  f={found}
                  onF={(f) => {
                    put(p.id, { s: 'found', f });
                  }}
                />
              ) : null}
              {found && readOnly ? (
                <p>
                  {foundWords(p.id, found)}
                  {found.again ? `. يُراجع ${found.again}` : ''}
                </p>
              ) : null}
              {found?.photo ? (
                <div className="v-films">
                  <AttachmentThumb
                    kind="image"
                    src={filmOf({
                      id: 90,
                      name: '',
                      kind: 'photo',
                      date: TODAY,
                      by: '',
                      teeth: [35, 36, 37],
                    })}
                    type="صورة داخل الفم"
                    title={p.name}
                    date={TODAY}
                  />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      {readOnly ? null : (
        <RestWell
          names={rest.map((p) => p.name)}
          onPress={() => {
            onExam({
              ...exam,
              looks: {
                ...exam.looks,
                ...Object.fromEntries(rest.map((p) => [p.id, { s: 'well' as const }])),
              },
            });
          }}
        />
      )}
    </Section>
  );
}
