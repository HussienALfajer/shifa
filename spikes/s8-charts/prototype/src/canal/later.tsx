// What a later visit needs in sight: the line of the safety questions above the canals (B-03a 8), and
// the stitches that are still in (B-03c 8).
import { Badge, Button } from '@shifa/ui';
import { askedTone, askedWords } from '../care/chips.tsx';
import { askedOf, byRisk, type Care, confirmed, DOCTOR, lineOf } from '../care/model.ts';
import { sameWaits } from '../care/said.tsx';
import { Box } from '../plans/ask.tsx';
import { openCase } from '../plans/frame.tsx';

/** One line, no window: what the file holds, and «لا تغيير» in one press. */
export function SafetyLine({
  care,
  acts,
  onCare,
  onOpen,
}: {
  care: Care;
  acts: boolean;
  onCare: (c: Care) => void;
  onOpen: () => void;
}) {
  const risks = byRisk(care.file).filter((i) => i.risk !== undefined || i.section === 'allergy');
  const known = askedOf(care) === 'known';
  const waits = sameWaits(care);
  return (
    <section
      aria-label="السلامة في هذه الجلسة"
      className="c-group border-border-default bg-bg-surface"
    >
      <div className="b2-between">
        <span className="b2-tags">
          <b>السلامة</b>
          <Badge tone={askedTone(care)}>{`الأسئلة: ${askedWords(care)}`}</Badge>
        </span>
        {acts ? (
          <span className="v-acts">
            {known ? (
              <Button
                size="sm"
                startIcon="check"
                disabled={waits !== undefined}
                onClick={() => {
                  onCare(confirmed(care, DOCTOR));
                }}
              >
                لا تغيير
              </Button>
            ) : null}
            <Button size="sm" variant="ghost" onClick={onOpen}>
              {known ? 'تغيّر شيء' : 'افتح الأسئلة'}
            </Button>
          </span>
        ) : null}
      </div>
      <p className="text-caption">
        {risks.length > 0 ? `في الملف: ${risks.map(lineOf).join('. ')}.` : 'لا خطر مسجّلًا في الملف.'}
        {known && acts ? ` ${waits ?? 'هل تغيّر شيء في صحة المريض أو أدويته؟'}` : ''}
      </p>
    </section>
  );
}

/** After «تم اليوم» or a session: the instructions that fit it (B-03c 12). */
export function ToGive({ to = 'give' }: { to?: string }) {
  return (
    <Button
      size="sm"
      startIcon="file-text"
      onClick={() => {
        openCase(to);
      }}
    >
      تعليمات للمريض
    </Button>
  );
}

export function Stitches({
  signer,
  out,
  onOut,
}: {
  signer: string;
  out: boolean;
  onOut: (out: boolean) => void;
}) {
  return (
    <Box
      title="القطب"
      end={<Badge tone={out ? 'success' : 'warning'}>{out ? 'أُزيلت' : 'ما زالت موجودة'}</Badge>}
    >
      <p>
        <b>{out ? 'أُزيلت القطب اليوم' : 'مكان السن 38: عددها 3'}</b>
      </p>
      <p className="text-caption text-text-muted">
        {out ? signer : 'وُضعت في 29/12/2026، وموعد إزالتها في 05/01/2027.'}
      </p>
      <div>
        {out ? (
          <Button
            size="sm"
            variant="ghost"
            startIcon="restart"
            onClick={() => {
              onOut(false);
            }}
          >
            تراجع
          </Button>
        ) : (
          <Button
            size="sm"
            startIcon="check"
            onClick={() => {
              onOut(true);
            }}
          >
            أُزيلت القطب
          </Button>
        )}
      </div>
    </Box>
  );
}
