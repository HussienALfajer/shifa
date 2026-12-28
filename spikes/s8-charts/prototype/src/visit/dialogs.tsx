// The questions that stop the work: why a tooth is extracted, what else is known of a record, and
// what was recorded wrong in a signed visit.
import { Button, Dialog, DialogContent } from '@shifa/ui';
import { useState } from 'react';
import { DETAIL, isFinding, REASONS } from './catalogue.ts';
import { doneToday, type Line, type Mouth, setFact, statusOf, TODAY, takeOff } from './mouth.ts';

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
  /** What it would end, each in words. */
  ends: readonly string[];
  /** Its reason is asked for. */
  reason: boolean;
  finish: (reason?: string) => void;
}
export function Before({ wait, onClose }: { wait: Waiting; onClose: () => void }) {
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
  onSave,
  onClose,
}: {
  line: Line;
  mouth: Mouth;
  me: string;
  onSave: (next: Mouth | string, words: string) => void;
  onClose: () => void;
}) {
  const { fact } = line;
  const [date, setDate] = useState('');
  const [why, setWhy] = useState('');
  const detail = DETAIL[line.item];
  const before = fact !== undefined && !fact.now;
  // A signed record keeps its details; a plan is still being made.
  const open = !before || line.layer === 'planned';
  const dated = /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(date.trim());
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
                onSave(setFact(mouth, line.key, { detail: v }), `${where}: ${v}`);
              }}
            />
          ) : null}
          {line.layer === 'planned' ? (
            <>
              <div className="v-field">
                <span>تم في يوم آخر</span>
                <div className="v-acts">
                  <input
                    dir="ltr"
                    aria-label="تاريخ العلاج"
                    placeholder={TODAY}
                    value={date}
                    onChange={(e) => {
                      setDate(e.target.value);
                    }}
                  />
                  <Button
                    disabled={!dated}
                    onClick={() => {
                      onSave(
                        doneToday(mouth, line, me, date.trim()),
                        `تم في ${date.trim()}: ${where}`,
                      );
                    }}
                  >
                    سجّله منجزًا
                  </Button>
                </div>
              </div>
              <Button
                onClick={() => {
                  onSave(
                    setFact(mouth, line.key, { referred: !fact?.referred }),
                    `${where}: ${fact?.referred ? 'يُعالج عندنا' : 'محوّل إلى طبيب آخر'}`,
                  );
                }}
              >
                {fact?.referred ? 'يُعالج عندنا' : 'محوّل إلى طبيب آخر'}
              </Button>
            </>
          ) : null}
          {!before && line.layer === 'existing' && !isFinding(line.item) && !fact?.done ? (
            <Choices
              label="أين عُمل؟"
              all={['خارج عيادتنا', 'في عيادتنا']}
              value={fact?.here ? 'في عيادتنا' : 'خارج عيادتنا'}
              onValue={(v) => {
                onSave(
                  setFact(mouth, line.key, { here: v === 'في عيادتنا' }),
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
