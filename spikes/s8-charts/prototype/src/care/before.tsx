// The page before an extraction, a surgery or a canal (B-03a 8 to 11): what was asked, what the file
// holds, the consent and the charge, on one page with one question. Nothing here stops the dentist.
import { Badge, Button } from '@shifa/ui';
import { useState } from 'react';
import { Ask, Box } from '../plans/ask.tsx';
import { Line } from '../plans/frame.tsx';
import type { History } from './asking.tsx';
import { askedTone, askedWords, type Reach } from './chips.tsx';
import { Holds, onWarfarin } from './holds.tsx';
import { inrCaution } from './inr.tsx';
import {
  type Asked,
  answered,
  askedOf,
  byRisk,
  type Care,
  confirmed,
  DOCTOR,
  deniedOn,
  endedOf,
  knownDay,
  knownSafe,
  pregnancyLeft,
  speakerKnown,
  spoken,
  type Work,
} from './model.ts';
import { questionsFor } from './questions.ts';
import { RightTeeth } from './right-teeth.tsx';
import { News, Pregnancy, sameWaits } from './said.tsx';
import { Who } from './who.tsx';

export interface OpTooth {
  n: number;
  /** Why it is extracted. */
  reason: string;
  /** The day of its last x-ray. */
  film?: string;
}
export interface Op {
  kind: Work;
  /** «تم اليوم», with its charge; else the work begins. */
  done: boolean;
  tooth: string;
  /** What is done, as it is written on the chart. */
  name: string;
  place: string;
  charge: string;
  consent: 'signed' | 'none' | 'unknown';
  /** The day of the signature. */
  signed: string;
  /** The teeth of an operation, named and confirmed once before it opens (B-03c 2). */
  teeth?: readonly OpTooth[];
  /** Signed for some teeth and not for these. */
  unsigned?: string;
  /** Another surgery, in its own words: «تصريف خراج السن 46». */
  words?: string;
}
const DOES: Readonly<Record<Work, string>> = { pull: 'القلع', canal: 'سحب العصب' };
const ON: Readonly<Record<Work, string>> = { pull: 'قلع السن', canal: 'سحب عصب السن' };

/** What is still missing, in the words the record keeps when the dentist goes on. */
function missing(care: Care, op: Op, reach: Reach): readonly string[] {
  const asks: Readonly<Record<Asked, string | undefined>> = {
    never: 'دون أسئلة السلامة',
    part: 'دون إكمال أسئلة السلامة',
    old: 'بأسئلة سلامة قديمة',
    known: 'دون السؤال اليوم',
    today: undefined,
  };
  const at = askedOf(care);
  return [
    reach === 'hidden' ? undefined : asks[at],
    at === 'today' && !speakerKnown(care) ? 'دون اسم من أجاب' : undefined,
    reach !== 'hidden' && ['known', 'today'].includes(at) && pregnancyLeft(care).length > 0
      ? 'دون السؤال عن الحمل'
      : undefined,
    op.consent === 'signed'
      ? undefined
      : op.consent === 'none'
        ? op.unsigned
          ? `دون موافقة على ${op.unsigned}`
          : 'دون موافقة'
        : 'دون موافقة على هذا الجهاز',
  ].filter((x) => x !== undefined);
}
const ASK: Readonly<Record<'never' | 'part' | 'old', string>> = {
  never: 'لم تُسأل من قبل. ما في الملف أدناه قد لا يكون كاملًا.',
  part: 'بعض الأسئلة لم يُسأل، فما أدناه قد لا يكون كاملًا.',
  old: 'مضى على الإجابات أكثر من سنة، فتُسأل من جديد.',
};

export function Before({
  care,
  op,
  reach,
  onSigned,
  onCare,
  onUndo,
  onAsk,
  onGo,
  onBack,
}: History & {
  care: Care;
  op: Op;
  reach: Reach;
  onSigned: () => void;
  /** Opens the questions; `straight` when something changed, so that it is not asked twice. */
  onAsk: (straight: boolean) => void;
  /** Goes on, with the words that are kept beside the treatment. */
  onGo: (kept: readonly string[]) => void;
  onBack: () => void;
}) {
  const [signing, setSigning] = useState(false);
  const lacks = missing(care, op, reach);
  const file = byRisk(care.file);
  const at = askedOf(care);
  const does = op.words ?? DOES[op.kind];
  const on = op.words ?? `${ON[op.kind]} ${op.tooth}`;
  const sure = op.teeth
    ? `أؤكد ${op.teeth.length > 1 ? 'الأسنان' : 'السن'} ${op.tooth}`
    : undefined;
  const ended = endedOf(care);
  const waits = sameWaits(care);
  const unknown = questionsFor(care.she).filter((q) => care.answers[q.id]?.say === 'unknown');
  const cautions = [
    op.kind === 'pull' && file.some(onWarfarin) ? inrCaution(care.inr, op.done) : undefined,
    unknown.length > 0 ? `لا يُعرف: ${unknown.map((q) => q.full).join('، ')}` : undefined,
  ].filter((x) => x !== undefined);
  const who = (
    <Who
      care={care}
      onSpeaker={(speaker) => {
        onCare(spoken(care, speaker), 'speaker');
      }}
    />
  );
  const act = sure
    ? op.done
      ? `${sure}: تم اليوم`
      : `${sure}، وأبدأ`
    : op.done
      ? 'تم اليوم'
      : `ابدأ ${does}`;
  const calm = lacks.length === 0 && cautions.length === 0;
  return (
    <>
      <div className="b2-between">
        <div>
          <h2 className="b2-title">{op.done ? `${on}: تم اليوم` : `قبل ${on}`}</h2>
          <p className="text-caption text-text-muted">{op.place}</p>
        </div>
        <Button variant="ghost" startIcon="arrow-back" onClick={onBack}>
          رجوع إلى الأسنان
        </Button>
      </div>
      <div className="b2-plan" data-last>
        <div className="b2-stack">
          {op.teeth ? <RightTeeth teeth={op.teeth} /> : null}
          <Box
            title="أسئلة السلامة"
            end={
              reach === 'hidden' ? null : <Badge tone={askedTone(care)}>{askedWords(care)}</Badge>
            }
          >
            {reach === 'hidden' ? (
              <Line icon="eye-slash">
                غير متاحة بعد: تنتظر مراجعة طبيب أسنان. أدناه ما في الملف وحده.
              </Line>
            ) : reach === 'offline' ? (
              <Line icon="wifi-slash" tone="warn">
                لا اتصال. هذا ما يعرفه هذا الجهاز منذ 09:10، والأسئلة تحتاج اتصالًا.
              </Line>
            ) : at === 'known' ? (
              <>
                <p>{`آخر إجابات في ${knownDay(care)}. اسأل الآن: هل تغيّر شيء في صحتك أو أدويتك؟`}</p>
                <News
                  care={care}
                  onAnswer={(id, a) => {
                    onCare(answered(care, id, a, DOCTOR));
                  }}
                />
                {who}
                {waits ? (
                  <Line icon="info" tone="warn">
                    {waits}
                  </Line>
                ) : null}
                <div className="v-acts">
                  <Button
                    variant="primary"
                    startIcon="check"
                    disabled={waits !== undefined}
                    onClick={() => {
                      onCare(confirmed(care, DOCTOR), 'same');
                    }}
                  >
                    لا تغيير
                  </Button>
                  <Button
                    onClick={() => {
                      onAsk(true);
                    }}
                  >
                    تغيّر شيء
                  </Button>
                </div>
              </>
            ) : at === 'today' ? (
              <>
                {speakerKnown(care) ? null : who}
                <Line icon="check" tone="good">
                  {`أُكّدت في هذه الزيارة. المجيب: ${care.last?.who ?? ''}. السائل: ${care.last?.by ?? ''}.`}
                </Line>
              </>
            ) : (
              <>
                <p>{ASK[at]}</p>
                <div>
                  <Button
                    variant="primary"
                    onClick={() => {
                      onAsk(true);
                    }}
                  >
                    اسأل الآن
                  </Button>
                </div>
              </>
            )}
            {reach === 'online' ? (
              <Pregnancy
                care={care}
                onAnswer={(id, a) => {
                  onCare(answered(care, id, a, DOCTOR));
                }}
              />
            ) : null}
          </Box>
          <Box title="ما في الملف الآن">
            {unknown.length > 0 ? (
              <Line icon="warning" tone="warn">
                {`جوابه «لا يعرف»: ${unknown.map((q) => q.full).join('، ')}. تأكد منه إن كان يغيّر عملك.`}
              </Line>
            ) : null}
            {file.length === 0 ? (
              knownSafe(care) ? (
                <Line icon="check-circle" tone="good">
                  لا مخاطر معروفة: كل الأسئلة جوابها «لا» اليوم، ولا شيء في الملف.
                </Line>
              ) : (
                <p className="text-text-muted">
                  لا شيء في الملف. هذا لا يعني أنه لا خطر: ليست كل الأجوبة «لا» اليوم.
                </p>
              )
            ) : (
              <ul className="c-rows">
                {file.map((i) => (
                  <Holds
                    key={i.id}
                    item={i}
                    denied={deniedOn(care, i)}
                    op={op}
                    inr={care.inr}
                    onInr={(inr) => {
                      onCare({ ...care, inr });
                    }}
                  />
                ))}
              </ul>
            )}
            {ended.map((q) => (
              <Line key={q.id} icon="warning" tone="warn">
                {`الجواب «نعم» عن: ${q.full}، ولا شيء عنه في الملف لأن طبيبًا أنهاه. تأكد منه.`}
              </Line>
            ))}
            {file.some((i) => i.risk) && !op.done ? (
              <Line icon="info">
                ما يُكتب بجانب كل خطر تذكير بما تتأكد منه، لا جرعة فيه ولا قرار. القرار لك.
              </Line>
            ) : null}
          </Box>
        </div>
        <div className="b2-stack">
          <Box title="الموافقة">
            {op.consent === 'signed' ? (
              <Line icon="check" tone="good">
                {`وُقّعت في ${op.signed} على ${does}.`}
              </Line>
            ) : (
              <Line icon="warning" tone="warn">
                {op.consent === 'none'
                  ? op.unsigned
                    ? `لا موافقة موقّعة على السن ${op.unsigned}. الموافقة على البقية وُقّعت في ${op.signed}.`
                    : 'لا موافقة موقّعة على هذا العمل.'
                  : 'لا موافقة على هذا الجهاز، وقد تكون موقّعة على جهاز آخر.'}
              </Line>
            )}
            {op.consent === 'none' ? (
              <div>
                <Button
                  onClick={() => {
                    setSigning(true);
                  }}
                >
                  وقّع الآن
                </Button>
              </div>
            ) : null}
          </Box>
          {op.done ? (
            <Box title="الحساب">
              <div className="b2-between">
                <span>{`${op.name}، ${op.tooth}`}</span>
                <b>
                  <bdi>{op.charge}</bdi>
                </b>
              </div>
              <Line icon="info">
                سعره في الخطة التي قبلها المريض. يُضاف عند «تم اليوم»، مرة واحدة.
              </Line>
            </Box>
          ) : null}
        </div>
      </div>
      <section aria-label="القرار" className="v-bar border-border-default bg-bg-surface">
        <Button
          variant={calm ? 'primary' : 'secondary'}
          size="lg"
          {...(calm ? { startIcon: 'check' as const } : {})}
          onClick={() => {
            onGo(lacks);
          }}
        >
          {lacks.length === 0 ? act : `${act} ${lacks.join('، و')}`}
        </Button>
        <Button
          variant="ghost"
          size="lg"
          startIcon="restart"
          disabled={onUndo === undefined}
          onClick={onUndo}
        >
          تراجع
        </Button>
        <span className="text-caption text-text-muted">
          {calm
            ? 'لا شيء ناقص.'
            : [
                cautions.length > 0 ? `انتبه. ${cautions.join('. ')}.` : '',
                lacks.length > 0 ? 'المتابعة ممكنة دائمًا، ويُحفظ معها ما نقص واسمك والوقت.' : '',
              ]
                .filter(Boolean)
                .join(' ')}
        </span>
      </section>
      {signing ? (
        <Ask
          title="هنا تفتح صفحة الموافقة"
          text="كما اعتمدتها في الجزء الثاني: يوقّع المريض على الجهاز أو على الورق، ثم تعود إلى هذه الصفحة."
          ok="للمعاينة: وقّعها المريض"
          no="رجوع"
          onOk={() => {
            onSigned();
            setSigning(false);
          }}
          onClose={() => {
            setSigning(false);
          }}
        />
      ) : null}
    </>
  );
}
