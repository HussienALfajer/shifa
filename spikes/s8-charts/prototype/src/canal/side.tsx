// Beside the canals: the sessions before this one, the x-rays of the tooth, and the money.
import {
  AttachmentThumb,
  Badge,
  Button,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@shifa/ui';
import { TODAY } from '../care/model.ts';
import { Box } from '../plans/ask.tsx';
import { filmOf } from '../visit/film.tsx';
import type { Money } from './asks.tsx';
import { FIRST_DAY, OTHER, type Session, sessionWords, type Work } from './model.ts';

export function Sessions({ before }: { before: readonly Session[] }) {
  return (
    <Box
      title="الجلسات السابقة"
      end={before.length > 0 ? <Badge>{String(before.length)}</Badge> : null}
    >
      {before.length === 0 ? (
        <p className="text-text-muted">هذه الجلسة الأولى.</p>
      ) : (
        before.map((s) => (
          <div key={s.day} className="c-stack">
            <b>{`في ${s.day}، ${s.by}`}</b>
            <p className="text-caption">{sessionWords(s).join(' · ')}</p>
          </div>
        ))
      )}
    </Box>
  );
}

const MARKS = ['قبل العلاج', 'قياس الطول', 'قياس القمع', 'بعد الحشو'];
export function Films({
  tooth,
  readOnly,
  marks,
  onMarks,
}: {
  tooth: number;
  readOnly: boolean;
  /** What each x-ray is, in the order of the pictures. */
  marks: readonly string[];
  onMarks: (marks: readonly string[]) => void;
}) {
  return (
    <Box title="صور السن">
      <ul className="k-films">
        {marks.map((m, i) => (
          <li key={String(i)} className="c-stack">
            <AttachmentThumb
              kind="image"
              src={filmOf({
                id: i,
                name: '',
                kind: 'xray',
                date: FIRST_DAY,
                by: OTHER,
                teeth: [tooth],
              })}
              type="صورة شعاعية"
              title={`السن ${String(tooth)}`}
              date={i === 2 ? TODAY : FIRST_DAY}
            />
            <span className="b2-between">
              <Badge tone={m ? 'neutral' : 'outline'}>{m || 'دون وصف'}</Badge>
              {readOnly ? null : (
                <Menu
                  onAction={(v) => {
                    onMarks(marks.map((x, at) => (at === i ? v : x)));
                  }}
                >
                  <MenuTrigger
                    icon="dots"
                    variant="ghost"
                    aria-label={`ما هذه الصورة؟ الصورة ${String(i + 1)}`}
                  />
                  <MenuContent>
                    {MARKS.map((w) => (
                      <MenuItem key={w} value={w}>
                        {w}
                      </MenuItem>
                    ))}
                  </MenuContent>
                </Menu>
              )}
            </span>
          </li>
        ))}
      </ul>
      {readOnly ? null : (
        <div>
          <Button size="sm" startIcon="upload">
            أضف صورة
          </Button>
        </div>
      )}
    </Box>
  );
}

export function MoneyBox({
  money,
  bill,
  readOnly,
  onPlan,
}: {
  money: Money;
  /** What finishing did, once it did. */
  bill: Work['bill'];
  readOnly: boolean;
  onPlan: () => void;
}) {
  return (
    <Box title="الحساب">
      {bill === 'before' ? (
        <p>حُسب 60 دولارًا حين اكتمل أول مرة، ويبقى سطرًا واحدًا. لا يُحسب مرة ثانية.</p>
      ) : money === 'agreed' ? (
        <p>محسوب في اتفاق التقسيط. لا يضيف اكتماله شيئًا.</p>
      ) : bill === 'free' ? (
        <p>سُجّل دون حساب، كما اخترت. لا يدفع المريض عنه شيئًا.</p>
      ) : bill === 'now' ? (
        <p>أُضيف 60 دولارًا إلى حساب الزيارة، مرة واحدة.</p>
      ) : money === 'plan' ? (
        <p>
          في الخطة بسعر 60 دولارًا، قبله المريض. البدء لا يُحسب، ويُحسب مرة واحدة حين تضغط «اكتمل».
        </p>
      ) : (
        <>
          <p>ليس في خطة، فلا يعرف الاستقبال أنه بدأ ولا يأخذ عنه دفعة.</p>
          {readOnly ? null : (
            <div>
              <Button size="sm" onClick={onPlan}>
                ضعه في خطة العلاج
              </Button>
            </div>
          )}
        </>
      )}
    </Box>
  );
}
