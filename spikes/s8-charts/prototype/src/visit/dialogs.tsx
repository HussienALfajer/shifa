// The questions that stop the work: why a tooth is extracted, what else is known of a record, and
// what was recorded wrong in a signed visit.
import { Button, Callout, DatePicker, Dialog, DialogContent } from '@shifa/ui';
import { useState } from 'react';
import { DETAIL, REASONS } from './catalogue.ts';
import { WHEN } from './lines.tsx';
import { isTreatment, type Line, type Mouth, setFact, statusOf, TODAY, takeOff } from './mouth.ts';

function Choices({
  label,
  all,
  value,
  onValue,
}: {
  label: string;
  all: readonly string[];
  value: string;
  onValue: (v: string) => void;
}) {
  return (
    <fieldset className="v-choices" aria-label={label}>
      <legend>{label}</legend>
      {all.map((a) => (
        <button
          key={a}
          type="button"
          aria-pressed={value === a}
          onClick={() => {
            onValue(a);
          }}
        >
          {a}
        </button>
      ))}
    </fieldset>
  );
}

/** A record that is not made before the dentist has seen what it does. */
export interface Waiting {
  title: string;
  action: string;
  /** The tooth goes out, or has gone out: what makes it bleed is said again. */
  out: boolean;
  /** What it would end, each in words. */
  ends: readonly string[];
  /** Its reason is asked for. */
  reason: boolean;
  finish: (reason?: string) => void;
}
export function Before({
  wait,
  thins,
  onClose,
}: {
  wait: Waiting;
  /** A medicine of this patient against clotting. */
  thins: string | undefined;
  onClose: () => void;
}) {
  const { ends } = wait;
  const [picked, setPicked] = useState('');
  const [own, setOwn] = useState('');
  const reason = own.trim() || picked;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={wait.title}
        description={
          wait.reason
            ? 'اختر سبب القلع. يظهر للمريض حين تشرح له الخطة أو ترسلها إليه.'
            : 'ينهي هذا ما سُجّل من قبل، ويبقى مقروءًا في تاريخ السن.'
        }
        closeLabel="إغلاق"
      >
        <div className="v-form">
          {wait.out && thins ? (
            <Callout tone="danger" title={`المريض يأخذ ${thins}`}>
              مضاد تخثر: قد يطول النزف بعد القلع.
            </Callout>
          ) : null}
          {wait.reason ? (
            <>
              <Choices
                label="السبب"
                all={REASONS}
                value={own.trim() === '' ? picked : ''}
                onValue={(v) => {
                  setPicked(v);
                  setOwn('');
                }}
              />
              <label className="v-field">
                سبب آخر
                <input
                  value={own}
                  maxLength={120}
                  onChange={(e) => {
                    setOwn(e.target.value);
                  }}
                />
              </label>
            </>
          ) : null}
          {ends.length > 0 ? (
            <div className="v-ends">
              <b>ينتهي بذلك:</b>
              <ul>
                {ends.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="v-acts">
            <Button
              variant="primary"
              disabled={wait.reason && reason === ''}
              onClick={() => {
                onClose();
                wait.finish(wait.reason ? reason : undefined);
              }}
            >
              {wait.action}
            </Button>
            <Button variant="ghost" onClick={onClose}>
              إلغاء
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function More({
  line,
  mouth,
  me,
  onDone,
  onSave,
  onClose,
}: {
  line: Line;
  mouth: Mouth;
  me: string;
  onDone: (l: Line, date: string) => void;
  onSave: (next: Mouth | string, words: string) => void;
  onClose: () => void;
}) {
  const { fact } = line;
  const [date, setDate] = useState<string | null>(null);
  const [why, setWhy] = useState('');
  const detail = DETAIL[line.item];
  const before = fact !== undefined && !fact.now;
  // A signed record keeps its details; a plan is still being made.
  const open = !before || line.layer === 'planned';
  const where = `السن ${String(line.n)}، ${line.name}`;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent title={where} description={statusOf(line)} closeLabel="إغلاق">
        <div className="v-form">
          {detail && open ? (
            <Choices
              label={detail.ask}
              all={detail.answers}
              value={fact?.detail ?? ''}
              onValue={(v) => {
                onSave(setFact(mouth, line, { detail: v }), `${where}: ${v}`);
              }}
            />
          ) : null}
          {line.layer === 'planned' ? (
            <>
              <div className="v-field">
                <DatePicker
                  label="تم في يوم آخر"
                  value={date}
                  onValueChange={setDate}
                  max="2026-12-28"
                  maxMessage="لا يكون العلاج المنجز بعد اليوم"
                />
                <div className="v-acts">
                  <Button
                    disabled={date === null || date > '2026-12-28'}
                    onClick={() => {
                      if (date === null) return;
                      onClose();
                      onDone(line, date.split('-').toReversed().join('/'));
                    }}
                  >
                    سجّله منجزًا
                  </Button>
                </div>
              </div>
              <Button
                onClick={() => {
                  onSave(
                    setFact(mouth, line, { referred: !fact?.referred }),
                    `${where}: ${fact?.referred ? 'يُعالج عندنا' : 'محوّل إلى طبيب آخر'}`,
                  );
                }}
              >
                {fact?.referred ? 'يُعالج عندنا' : 'محوّل إلى طبيب آخر'}
              </Button>
            </>
          ) : null}
          {!before && line.layer === 'existing' && isTreatment(line.item) ? (
            <Choices
              label={line.item === 'extracted' ? 'متى قُلع؟' : 'متى عُمل؟'}
              all={WHEN.map((w) => w.name)}
              value={
                WHEN.find((w) => (fact?.done ? w.value === 'today' : w.value === fact?.where))
                  ?.name ?? ''
              }
              onValue={(v) => {
                const when = WHEN.find((w) => w.name === v)?.value;
                onSave(
                  setFact(mouth, line, {
                    done: when === 'today' ? TODAY : undefined,
                    where: when === 'here' || when === 'else' ? when : undefined,
                  }),
                  `${where}: عُمل ${v}`,
                );
              }}
            />
          ) : null}
          {before ? (
            <div className="v-field">
              <span>{`سُجّل في زيارة موقّعة (${fact.date})، فلا يُحذف. إن كان خطأً فأنهِه بسبب، ويبقى مقروءًا.`}</span>
              <div className="v-acts">
                <input
                  aria-label="سبب الخطأ"
                  placeholder="مثل: السن المقصود 26"
                  value={why}
                  onChange={(e) => {
                    setWhy(e.target.value);
                  }}
                />
                <Button
                  variant="danger"
                  disabled={why.trim() === ''}
                  onClick={() => {
                    onSave(takeOff(mouth, line, me, why.trim()), `سُجّل خطأً: ${where}`);
                  }}
                >
                  سُجّل خطأً
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
