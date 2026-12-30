// The chips of every clinical header. `AlertChipList` of @shifa/ui knows seven kinds; the six risks of
// B-03a are drawn here with its own looks until they join it. Red stays for a severe allergy alone.
import {
  AlertChip,
  type BadgeTone,
  Button,
  cn,
  Icon,
  type IconName,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@shifa/ui';
import { useEffect, useRef } from 'react';
import {
  type Asked,
  askedOf,
  type Care,
  type FileItem,
  knownDay,
  leftOf,
  pregnancyLeft,
  RISKS,
  type RiskKey,
  speakerKnown,
} from './model.ts';

function RiskChip({ risk, name, app }: { risk: RiskKey; name: string; app: boolean }) {
  const { word, icon } = RISKS[risk];
  // «مناعة ضعيفة» says it all: no illness is ever named beside it.
  const alone = risk === 'immunity' || name === '';
  return (
    <span
      className={cn(
        'inline-flex max-w-full min-h-(--shifa-size-control-sm) items-center gap-2 rounded-pill border px-3 py-1',
        'border-alert-warning-border bg-alert-warning-bg font-ui text-data leading-heading text-alert-warning-fg',
        app && 'border-dashed',
      )}
    >
      <Icon name={icon} />
      <span className="min-w-0 break-words">
        <span className="font-semibold">{alone ? name || word : `${word}:`}</span>
        {alone ? null : ` ${name}`}
        {app ? <span className="text-caption"> · قالها المريض، لم تُؤكَّد</span> : null}
      </span>
    </span>
  );
}
const short = (i: FileItem) =>
  // «أشعة على الفك» says it already: only its year is added.
  i.risk === 'jaw_radiation' ? (i.detail ?? '') : i.past ? `${i.name}، سابقًا` : i.name;
/** One chip for a line of the file, or none: a mild illness without a risk stays in the file. */
export function chipOf(i: FileItem) {
  const source = i.source === 'app' ? 'self_reported' : 'clinic';
  if (i.section === 'allergy')
    return (
      <AlertChip
        kind="allergy"
        severity={i.severe ? 'critical' : 'warning'}
        label={i.name}
        source={source}
      />
    );
  if (i.risk) return <RiskChip risk={i.risk} name={short(i)} app={i.source === 'app'} />;
  if (i.section === 'pregnancy')
    return (
      <AlertChip
        kind="pregnancy"
        severity="info"
        {...(i.detail ? { detail: `الولادة ${i.detail}` } : {})}
      />
    );
  if (i.section === 'chronic')
    return <AlertChip kind="chronic" severity="warning" label={i.name} source={source} />;
  if (i.section === 'note')
    return <AlertChip kind="flagged" severity="info" label={i.name} source={source} />;
  return null;
}
const RANK = (i: FileItem) =>
  i.severe ? 0 : i.section === 'allergy' ? 1 : i.risk ? 2 : i.section === 'chronic' ? 3 : 4;

export function Chips({ care, max = 4 }: { care: Care; max?: number }) {
  const { file } = care;
  const shown = [...file]
    .filter((i) => i.risk !== undefined || !['medicine', 'social'].includes(i.section))
    .sort((a, b) => RANK(a) - RANK(b));
  // An allergy or a risk is never behind «+N».
  const allergies = shown.filter((i) => i.section === 'allergy').length;
  const pinned = allergies + shown.filter((i) => i.risk !== undefined).length;
  const first = shown.slice(0, Math.max(max, pinned));
  const rest = shown.slice(first.length);
  const noAllergy = [
    'penicillin',
    'antibiotic',
    'anaesthetic',
    'painkiller',
    'latex',
    'else',
  ].every((q) => care.answers[q]?.say === 'no');
  return (
    <ul aria-label="تنبيهات المريض" className="c-chips">
      {allergies > 0 ? null : (
        <li>
          <AlertChip
            kind={noAllergy ? 'no_known_allergy' : 'allergy_not_recorded'}
            severity="none"
          />
        </li>
      )}
      {first.map((i) => (
        <li key={i.id}>{chipOf(i)}</li>
      ))}
      {rest.length > 0 ? (
        <li>
          <Popover>
            <PopoverTrigger variant="ghost">
              <bdi dir="ltr" aria-hidden="true">{`+${String(rest.length)}`}</bdi>
              <span className="sr-only">{`بقية التنبيهات، عددها ${String(rest.length)}`}</span>
            </PopoverTrigger>
            <PopoverContent title="تنبيهات المريض">
              <ul className="c-chips">
                {rest.map((i) => (
                  <li key={i.id}>{chipOf(i)}</li>
                ))}
              </ul>
            </PopoverContent>
          </Popover>
        </li>
      ) : null}
    </ul>
  );
}

/** Where the questions stand, in one phrase, the same wherever it is read. */
export function askedWords(c: Care): string {
  const pregnancy = pregnancyLeft(c).length > 0;
  const said: Readonly<Record<Asked, string>> = {
    never: 'لم تُسأل',
    part: `بقي منها ${String(leftOf(c).length)}`,
    old: `قديمة، من ${c.last?.day ?? ''}`,
    known: `من ${knownDay(c)}`,
    today: !speakerKnown(c)
      ? 'أُجيبت اليوم، دون اسم من أجاب'
      : pregnancy
        ? 'أُكّدت اليوم، وبقي سؤال الحمل'
        : 'أُكّدت اليوم',
  };
  return said[askedOf(c)];
}
/** Green is for what was said today alone; what is only known is grey. */
export const askedTone = (c: Care): BadgeTone => {
  const at = askedOf(c);
  return at === 'today' && pregnancyLeft(c).length === 0 && speakerKnown(c)
    ? 'success'
    : at === 'known'
      ? 'neutral'
      : 'warning';
};
const MARK: Readonly<Record<Asked, IconName>> = {
  never: 'warning',
  part: 'clock',
  old: 'clock',
  known: 'clock',
  today: 'check-circle',
};
export type Reach = 'online' | 'offline' | 'hidden' | 'read';
export function Head({
  care,
  reach,
  signed = false,
  onQuestions,
}: {
  care: Care;
  reach: Reach;
  signed?: boolean;
  onQuestions: () => void;
}) {
  const { child, she } = care;
  const box = useRef<HTMLElement>(null);
  // The row of sections stands right under the head, however many lines the chips take.
  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const seen = new ResizeObserver(() => {
      document.documentElement.style.setProperty('--c-head', `${String(el.offsetHeight)}px`);
    });
    seen.observe(el);
    return () => {
      seen.disconnect();
    };
  }, []);
  const who = child
    ? ['طفل تجريبي', 'ملف 1061 · ذكر · 9 سنوات']
    : she
      ? ['مريضة تجريبية', 'ملف 1077 · أنثى · 31 سنة']
      : ['مريض تجريبي', 'ملف 1042 · ذكر · 62 سنة'];
  return (
    <section
      ref={box}
      className="c-head border-border-default bg-bg-surface"
      aria-label="هوية المريض"
    >
      <div className="c-who">
        <h1>{who[0]}</h1>
        <span className="text-caption text-text-muted">{who[1]}</span>
        {signed ? <span className="text-caption text-status-success-fg">زيارة موقّعة</span> : null}
        {reach === 'hidden' ? null : (
          <Button size="sm" variant="ghost" startIcon={MARK[askedOf(care)]} onClick={onQuestions}>
            {`أسئلة السلامة: ${askedWords(care)}`}
          </Button>
        )}
      </div>
      <Chips care={care} />
    </section>
  );
}
