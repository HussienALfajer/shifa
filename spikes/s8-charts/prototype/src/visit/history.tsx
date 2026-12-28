// What happened to one tooth, the newest first: records, treatments, plans, photos and mistakes.
import { Drawer, DrawerContent } from '@shifa/ui';
import { toothName } from '../words.ts';
import { filmOf } from './film.tsx';
import type { Mouth } from './mouth.ts';
import { historyOf, type Photo } from './past.ts';

const TONE = {
  found: 'مشاهدة',
  plan: 'خطة',
  done: 'علاج',
  wrong: 'أُنهي',
  photo: 'صورة',
  words: 'كلام',
} as const;

export function History({
  mouth,
  n,
  onPhoto,
  onClose,
}: {
  mouth: Mouth;
  n: number;
  onPhoto: (p: Photo) => void;
  onClose: () => void;
}) {
  const events = historyOf(mouth, n);
  const days = [...new Set(events.map((e) => e.date))];
  const diagnoses = mouth.diagnoses[n] ?? [];
  const note = mouth.notes[n];
  return (
    <Drawer
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DrawerContent
        title={`تاريخ السن ${String(n)}`}
        description={toothName(n)}
        closeLabel="إغلاق"
      >
        <div className="v-history">
          {diagnoses.length > 0 ? (
            <p>
              <b>التشخيص: </b>
              {diagnoses.join('، ')}
            </p>
          ) : null}
          {note ? (
            <p>
              <b>ملاحظة: </b>
              {note}
            </p>
          ) : null}
          {events.length === 0 ? (
            <p className="text-text-muted">لم يُسجَّل شيء على هذا السن حتى الآن.</p>
          ) : null}
          <ol>
            {days.map((day) => (
              <li key={day}>
                <h3>{day}</h3>
                <ul>
                  {events
                    .filter((e) => e.date === day)
                    .map((e) => (
                      <li key={e.id} data-tone={e.tone}>
                        <span className="v-kind">{TONE[e.tone]}</span>
                        <div>
                          <b>
                            {e.tone === 'wrong' ? <s>{e.what}</s> : e.what}
                            {e.n === n
                              ? ''
                              : ` (على ${e.n > 50 ? 'اللبني' : 'الدائم'} ${String(e.n)})`}
                          </b>
                          {e.more === '' ? null : <span>{e.more}</span>}
                          <small>{e.by}</small>
                          {e.photo ? (
                            <button
                              type="button"
                              className="v-open-film"
                              aria-label={`افتح ${e.what} ${e.date}`}
                              onClick={() => {
                                if (e.photo) onPhoto(e.photo);
                              }}
                            >
                              <img src={filmOf(e.photo)} alt="" />
                            </button>
                          ) : null}
                        </div>
                      </li>
                    ))}
                </ul>
              </li>
            ))}
          </ol>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
