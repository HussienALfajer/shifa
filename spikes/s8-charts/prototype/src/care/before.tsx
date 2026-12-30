// The page before an extraction, a surgery or a canal (B-03a 8 to 11): what was asked, what the file
// holds, the consent and the charge, on one page with one question. Nothing here stops the dentist.
import { Badge, Button, Callout, DecimalField } from '@shifa/ui';
import { useState } from 'react';
import { Ask, Box } from '../plans/ask.tsx';
import { Line } from '../plans/frame.tsx';
import { askedWords, chipOf, type Reach } from './chips.tsx';
import {
  answered,
  byRisk,
  type Care,
  DOCTOR,
  type FileItem,
  type Inr,
  type InrWord,
  inrAge,
  inrWord,
  knownSafe,
  lineOf,
  RISKS,
  SECTION,
  TODAY,
} from './model.ts';
import { questionsFor } from './questions.ts';
import { Answers3 } from './row.tsx';

export interface Op {
  kind: 'pull' | 'canal';
  /** «تم اليوم», with its charge; else the work begins. */
  done: boolean;
  title: string;
  place: string;
  consent: 'signed' | 'none' | 'unknown';
  /** The day of the signature, when it was given on this page. */
  signed?: string;
}
const INR: Readonly<Record<InrWord, readonly ['warning' | 'success', string]>> = {
  none: ['warning', 'لا قيمة مسجّلة. قِسها قبل أن تبدأ.'],
  old: ['warning', 'مضى عليها أكثر من 72 ساعة. قِسها من جديد قبل أن تبدأ.'],
  stable: ['warning', 'مضى عليها أكثر من يوم. تكفي فقط لمريض قيمه مستقرة، وإلا فقِسها من جديد.'],
  high: [
    'warning',
    'القيمة 4 أو أكثر: أجّل العمل. إن كان عاجلًا فأحل المريض، وأخبر من يصف له الوارفارين.',
  ],
  fresh: ['success', 'القيمة أقل من 4، وعمرها يوم أو أقل.'],
};
function InrBox({ inr, onInr }: { inr: Inr | undefined; onInr: (i: Inr) => void }) {
  const [text, setText] = useState('');
  const word = inrWord(inr);
  const n = Number(text);
  return (
    <div className="c-inr border-border-default">
      <b>
        {inr ? (
          <>
            آخر قيمة INR: <bdi dir="ltr">{inr.value.toFixed(1)}</bdi>، {inrAge(inr)}
          </>
        ) : (
          'قيمة INR'
        )}
      </b>
      <Callout tone={INR[word][0]}>{INR[word][1]}</Callout>
      <div className="c-inline">
        <div className="c-short">
          <DecimalField
            label="قيمة جديدة"
            scale={1}
            min="0.8"
            max="15"
            value={text}
            onValueChange={setText}
          />
        </div>
        <Button
          disabled={!(n >= 0.8 && n <= 15)}
          onClick={() => {
            onInr({ value: n, hours: 0 });
            setText('');
          }}
        >
          سجّلها
        </Button>
      </div>
    </div>
  );
}

function Holds({
  item,
  op,
  inr,
  onInr,
}: {
  item: FileItem;
  op: Op;
  inr: Inr | undefined;
  onInr: (i: Inr) => void;
}) {
  const risk = item.risk ? RISKS[item.risk] : undefined;
  return (
    <li className="c-held">
      <div className="b2-between">
        <div className="b2-what">
          <b>{lineOf(item)}</b>
          <span className="text-caption text-text-muted">
            {[SECTION[item.section], item.by, item.day].join(' · ')}
          </span>
        </div>
        <span className="b2-tags">
          {item.source === 'prescribed' ? <Badge tone="info">وُصف هنا بعد آخر إجابات</Badge> : null}
          {item.source === 'app' ? <Badge tone="info">ذكره المريض، لم يُؤكَّد</Badge> : null}
          {item.risk || item.severe ? chipOf(item) : null}
        </span>
      </div>
      {risk ? (
        <div className="c-advice">
          <p>{risk.advice}</p>
          <p className="text-caption text-text-muted">{`المصدر: ${risk.source}`}</p>
        </div>
      ) : null}
      {item.name === 'وارفارين' && op.kind === 'pull' ? <InrBox inr={inr} onInr={onInr} /> : null}
    </li>
  );
}

const WAS = { pull: 'القلع', canal: 'سحب العصب' } as const;
/** What is still missing, in the words the record keeps when the dentist goes on. */
function missing(care: Care, op: Op, reach: Reach) {
  const asks: Readonly<Record<Care['asked'], string | undefined>> = {
    never: 'دون أسئلة السلامة',
    part: 'دون إكمال أسئلة السلامة',
    old: 'بأسئلة سلامة قديمة',
    known: 'دون سؤال المريض اليوم',
    today: undefined,
  };
  return [
    reach === 'hidden' ? undefined : asks[care.asked],
    care.she && !care.pregnancyToday && ['known', 'today'].includes(care.asked)
      ? 'دون السؤال عن الحمل'
      : undefined,
    op.consent === 'signed'
      ? undefined
      : op.consent === 'none'
        ? 'دون موافقة'
        : 'دون موافقة على هذا الجهاز',
  ].filter((x) => x !== undefined);
}

export function Before({
  care,
  op,
  reach,
  inr,
  onInr,
  onSigned,
  onCare,
  onAsk,
  onGo,
  onBack,
}: {
  care: Care;
  op: Op;
  reach: Reach;
  /** The last INR of the file. */
  inr: Inr | undefined;
  onInr: (i: Inr) => void;
  onSigned: () => void;
  onCare: (c: Care) => void;
  onAsk: () => void;
  /** Goes on, with the words that are kept beside the treatment. */
  onGo: (kept: readonly string[]) => void;
  onBack: () => void;
}) {
  const [signing, setSigning] = useState(false);
  const lacks = missing(care, op, reach);
  const file = byRisk(care.file);
  const answerable = reach === 'online';
  const open = questionsFor(care.she).filter((q) => care.answers[q.id]?.say === 'unknown');
  const act = op.done ? 'تم اليوم' : op.kind === 'pull' ? 'ابدأ القلع' : 'ابدأ سحب العصب';
  const known = care.asked === 'known';
  return (
    <>
      <div className="b2-between">
        <div>
          <h2 className="b2-title">{op.title}</h2>
          <p className="text-caption text-text-muted">{op.place}</p>
        </div>
        <Button variant="ghost" startIcon="arrow-back" onClick={onBack}>
          رجوع إلى الأسنان
        </Button>
      </div>
      <div className="b2-plan" data-last>
        <div className="b2-stack">
          <Box
            title="أسئلة السلامة"
            end={
              reach === 'hidden' ? null : (
                <Badge tone={care.asked === 'today' ? 'success' : 'warning'}>
                  {askedWords(care)}
                </Badge>
              )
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
            ) : known ? (
              <>
                <p>
                  {`آخر إجابات في ${care.last?.day ?? ''}. اسأل المريض الآن: هل تغيّر شيء في صحتك أو أدويتك؟`}
                </p>
                <div className="v-acts">
                  <Button
                    variant="primary"
                    startIcon="check"
                    onClick={() => {
                      onCare({
                        ...care,
                        asked: 'today',
                        last: { day: TODAY, by: DOCTOR, who: care.last?.who ?? 'المريض' },
                      });
                    }}
                  >
                    لا تغيير
                  </Button>
                  <Button onClick={onAsk}>تغيّر شيء</Button>
                </div>
              </>
            ) : care.asked === 'today' ? (
              <Line icon="check" tone="good">
                {`أُجيبت كلها وأُكّدت في هذه الزيارة. سأل ${care.last?.by ?? DOCTOR}.`}
              </Line>
            ) : (
              <>
                <p>
                  {care.asked === 'never'
                    ? 'لم يُسأل هذا المريض من قبل. ما في الملف أدناه قد لا يكون كاملًا.'
                    : care.asked === 'part'
                      ? 'بعض الأسئلة لم يُسأل، فما أدناه قد لا يكون كاملًا.'
                      : 'مضى على الإجابات أكثر من سنة، فتُسأل من جديد.'}
                </p>
                <div className="v-acts">
                  <Button variant="primary" onClick={onAsk}>
                    اسأل الآن
                  </Button>
                </div>
              </>
            )}
            {care.she && answerable ? (
              <div className="c-ask c-alone border-border-default">
                <div className="c-name">
                  <b>حامل الآن؟</b>
                  <span className="text-caption text-text-muted">
                    تُسأل في كل زيارة فيها قلع أو جراحة أو سحب عصب.
                  </span>
                </div>
                <Answers3
                  name="حامل الآن؟"
                  say={care.pregnancyToday ? care.answers['pregnant']?.say : undefined}
                  onSay={(s) => {
                    const next = answered(
                      care,
                      'pregnant',
                      s ? { say: s, detail: {} } : { say: 'no', detail: {} },
                      DOCTOR,
                    );
                    onCare({ ...next, asked: care.asked, pregnancyToday: s !== undefined });
                  }}
                />
              </div>
            ) : null}
          </Box>
          <Box title="ما في الملف الآن">
            {file.length === 0 ? (
              knownSafe(care) ? (
                <Line icon="check-circle" tone="good">
                  لا مخاطر معروفة: كل الأسئلة جوابها «لا» اليوم، ولا شيء في الملف.
                </Line>
              ) : (
                <p className="text-text-muted">
                  لا شيء في الملف. هذا لا يعني أنه لا خطر: لم تُجب كل الأسئلة اليوم.
                </p>
              )
            ) : (
              <ul className="c-rows">
                {file.map((i) => (
                  <Holds key={i.id} item={i} op={op} inr={inr} onInr={onInr} />
                ))}
              </ul>
            )}
            {open.length > 0 ? (
              <Line icon="info" tone="warn">
                {`لا يعرف المريض: ${open.map((q) => q.name).join('، ')}.`}
              </Line>
            ) : null}
            {file.some((i) => i.risk) ? (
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
                {`وُقّعت ${op.signed ?? '02/01/2027'} على ${WAS[op.kind]}.`}
              </Line>
            ) : (
              <>
                <Line icon="warning" tone="warn">
                  {op.consent === 'none'
                    ? 'لا موافقة موقّعة على هذا العمل.'
                    : 'لا موافقة على هذا الجهاز، وقد تكون موقّعة على جهاز آخر.'}
                </Line>
                {op.consent === 'none' ? (
                  <Button
                    onClick={() => {
                      setSigning(true);
                    }}
                  >
                    وقّع الآن
                  </Button>
                ) : null}
              </>
            )}
          </Box>
          {op.done ? (
            <Box title="الحساب">
              <div className="b2-between">
                <span>قلع جراحي، 38</span>
                <b>
                  <bdi>900 ل.ت</bdi>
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
          variant={lacks.length === 0 ? 'primary' : 'secondary'}
          size="lg"
          {...(lacks.length === 0 ? { startIcon: 'check' as const } : {})}
          onClick={() => {
            onGo(lacks);
          }}
        >
          {lacks.length === 0 ? act : `${act} ${lacks.join('، و')}`}
        </Button>
        <span className="text-caption text-text-muted">
          {lacks.length === 0
            ? 'لا شيء ناقص.'
            : 'المتابعة ممكنة دائمًا. يُحفظ مع العمل ما نقص، واسمك والوقت.'}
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
