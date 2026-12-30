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
import { useState } from 'react';
import { TODAY } from '../care/model.ts';
import { Box } from '../plans/ask.tsx';
import { Line } from '../plans/frame.tsx';
import { filmOf } from '../visit/film.tsx';
import type { Money } from './asks.tsx';
import { FIRST_DAY, OTHER, type Session, sessionWords } from './model.ts';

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
            {s.next ? <Line icon="warning" tone="warn">{`ترك لك: ${s.next}`}</Line> : null}
            <p className="text-caption">{sessionWords({ ...s, next: '' }).join(' · ')}</p>
          </div>
        ))
      )}
    </Box>
  );
}

const MARKS = ['قبل العلاج', 'قياس الطول', 'قياس القمع', 'بعد الحشو'];
export function Films({ tooth, readOnly }: { tooth: number; readOnly: boolean }) {
  const [marks, setMarks] = useState<readonly string[]>(['قبل العلاج', 'قياس الطول', '']);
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
                    setMarks(marks.map((x, at) => (at === i ? v : x)));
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
  done,
  readOnly,
  onPlan,
}: {
  money: Money;
  done: boolean;
  readOnly: boolean;
  onPlan: () => void;
}) {
  return (
    <Box title="الحساب">
      {money === 'plan' ? (
        <p>
          {done
            ? 'أُضيف 60 دولارًا إلى حساب الزيارة، كما في الخطة.'
            : 'في الخطة بسعر 60 دولارًا، قبله المريض. البدء لا يُحسب، ويُحسب مرة واحدة حين تضغط «اكتمل».'}
        </p>
      ) : money === 'agreed' ? (
        <p>محسوب في اتفاق التقسيط. لا يضيف اكتماله شيئًا.</p>
      ) : (
        <>
          <p>ليس في خطة، فلا يعرف الاستقبال أنه بدأ ولا يأخذ عنه دفعة.</p>
          {readOnly || done ? null : (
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
