// «نصوص الموافقات» of a clinic: its own texts, their versions, and reading Shifa's.
import { Badge, Button, Callout, Input, Textarea } from '@shifa/ui';
import { useState } from 'react';
import { ShifaText } from './admin-texts.tsx';
import { Ask } from './ask.tsx';
import { GENERAL_TEXT, KINDS, PULL_TEXT } from './consent-text.ts';
import { Crumbs, Line } from './frame.tsx';

const FIELDS = [
  'ما الذي سنفعله',
  'لماذا',
  'ما قد يحدث بعده',
  'حلول أخرى',
  'إن لم تفعل شيئًا',
] as const;
function Editor({
  kind,
  next,
  onSave,
  onClose,
}: {
  kind: string;
  /** The number this text gets when it is saved. */
  next: number;
  onSave: () => void;
  onClose: () => void;
}) {
  const old = kind === 'قلع' ? PULL_TEXT : kind === 'عامة' ? GENERAL_TEXT : undefined;
  const [title, setTitle] = useState(old?.title ?? `موافقة على ${kind}`);
  const [parts, setParts] = useState<Readonly<Record<string, string>>>(
    Object.fromEntries((old?.parts ?? []).map(([k, v]) => [k, v.join('\n')])),
  );
  const [say, setSay] = useState(old?.say ?? '');
  const [see, setSee] = useState(false);
  const empty = FIELDS.filter((f) => !(parts[f] ?? '').trim());
  return (
    <Ask
      title={`نص العيادة: ${kind}`}
      text={
        next > 1
          ? `يُحفظ كنسخة ${String(next)}. ما وُقّع من قبل يبقى على نصه.`
          : 'كلام بسيط يفهمه المريض وحده.'
      }
      wide
      ok={next > 1 ? `احفظ النسخة ${String(next)}` : 'احفظ النص'}
      off={empty.length > 0 || say.trim() === ''}
      onOk={onSave}
      onClose={onClose}
    >
      <Callout tone="warning" title="لا تراجع شفاء نص العيادة">
        ما فيه على مسؤولية العيادة. الأفضل أن يقرأه محامٍ قبل أن يوقّعه مريض.
      </Callout>
      {see ? (
        <article className="bc-text bc-look border-border-default">
          <h1>{title}</h1>
          {FIELDS.map((f) => (
            <section key={f}>
              <h2>{f}</h2>
              <p className="bc-lines">{parts[f] ?? '—'}</p>
            </section>
          ))}
          <p className="bc-say">{say}</p>
        </article>
      ) : (
        <>
          <Input label="العنوان" required value={title} onValueChange={setTitle} />
          {FIELDS.map((f) => (
            <Textarea
              key={f}
              label={f}
              required
              value={parts[f] ?? ''}
              onValueChange={(v) => {
                setParts({ ...parts, [f]: v });
              }}
              hint={f === 'ما قد يحدث بعده' ? 'كل خطر في سطر.' : undefined}
            />
          ))}
          <Textarea label="ما يوقّع عليه المريض" required value={say} onValueChange={setSay} />
        </>
      )}
      <div>
        <Button
          size="sm"
          startIcon={see ? 'pencil' : 'eye'}
          onClick={() => {
            setSee(!see);
          }}
        >
          {see ? 'عد إلى الكتابة' : 'كما يقرؤه المريض'}
        </Button>
      </div>
    </Ask>
  );
}

const SIGNED: Readonly<Record<number, string>> = {
  3: 'د. سمر العلي، 20/12/2026 · وقّع عليها 14 مريضًا',
  2: 'د. سمر العلي، 02/11/2026 · وقّع عليها 31 مريضًا',
  1: 'صاحب العيادة، 14/10/2026 · وقّع عليها 3 مرضى',
};
export function ClinicTexts({ id }: { id: 'usual' | 'ready' | 'edit' | 'versions' }) {
  const [kind, setKind] = useState<string | undefined>(id === 'edit' ? 'قلع' : undefined);
  const [own, setOwn] = useState<Readonly<Record<string, number>>>({ قلع: 3, عامة: 1 });
  const [old, setOld] = useState<string | undefined>(id === 'versions' ? 'قلع' : undefined);
  const [read, setRead] = useState<string>();
  const [said, setSaid] = useState('');
  /** A text put away keeps its versions and is not offered. */
  const [away, setAway] = useState<readonly string[]>([]);
  const versions = old ? [...Array(own[old] ?? 0).keys()].map((n) => n + 1).reverse() : [];
  const ready = id === 'ready';
  return (
    <div className="v-visit">
      <Crumbs way={['الإعدادات', 'نصوص الموافقات']} />
      <h1 className="b2-title">نصوص الموافقات</h1>
      <p className="text-caption text-text-muted">
        ما يقرؤه المريض ويوقّعه قبل العلاج. نص العيادة، إن وُجد، يُعرض قبل نص شفاء.
      </p>
      {ready ? null : (
        <Callout title="نصوص شفاء لم تُفتح بعد">
          تنتظر مراجعة طبيب أسنان ومحامٍ سوري. إلى ذلك الحين يكتب صاحب العيادة أو طبيب الأسنان نصه.
        </Callout>
      )}
      <ul className="b2-rows b2-boxed bg-bg-surface border-border-default">
        {KINDS.map((k) => {
          const has = own[k] !== undefined && !away.includes(k);
          return (
            <li key={k} className="b2-row">
              <div className="b2-what">
                <b>{k}</b>
                <span className="b2-tags">
                  {has ? (
                    <Badge tone="success">{`نص العيادة، نسخة ${String(own[k])}`}</Badge>
                  ) : ready ? (
                    <Badge tone="info">نص شفاء، راجعه طبيب ومحامٍ</Badge>
                  ) : (
                    <Badge tone="warning">لا نص</Badge>
                  )}
                  {away.includes(k) ? <Badge>نص العيادة مؤرشف</Badge> : null}
                </span>
              </div>
              <div className="v-acts">
                {!has && ready ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setRead(k);
                    }}
                  >
                    اقرأ النص
                  </Button>
                ) : null}
                {own[k] !== undefined ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setOld(k);
                    }}
                  >
                    النسخ السابقة
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  onClick={() => {
                    setKind(k);
                  }}
                >
                  {has ? 'عدّله' : 'اكتب نص العيادة'}
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      {said ? (
        <div role="status">
          <Line icon="check" tone="good">
            {said}
          </Line>
        </div>
      ) : null}
      {read ? (
        <ShifaText
          kind={read}
          onClose={() => {
            setRead(undefined);
          }}
        />
      ) : null}
      {kind ? (
        <Editor
          kind={kind}
          next={(own[kind] ?? 0) + 1}
          onClose={() => {
            setKind(undefined);
          }}
          onSave={() => {
            setOwn({ ...own, [kind]: (own[kind] ?? 0) + 1 });
            setAway(away.filter((x) => x !== kind));
            setSaid(
              `حُفظ نص «${kind}»، نسخة ${String((own[kind] ?? 0) + 1)}. تُعرض على المرضى من الآن.`,
            );
            setKind(undefined);
          }}
        />
      ) : null}
      {old ? (
        <Ask
          title={`نسخ نص «${old}»`}
          text="لا تُحذف نسخة، لأن مرضى وقّعوا عليها."
          no="إغلاق"
          onClose={() => {
            setOld(undefined);
          }}
        >
          <ul className="b2-rows">
            {versions.map((n) => (
              <li key={n} className="b2-row">
                <div className="b2-what">
                  <b>{`نسخة ${String(n)}`}</b>
                  <span className="text-caption text-text-muted">
                    {(old === 'قلع' ? SIGNED[n] : undefined) ??
                      'د. سمر العلي، اليوم · لم يوقّع عليها أحد'}
                  </span>
                </div>
                {n === versions[0] && !away.includes(old) ? (
                  <Badge tone="success">المستعملة الآن</Badge>
                ) : null}
              </li>
            ))}
          </ul>
          {away.includes(old) ? null : (
            <div className="v-acts">
              <Button
                size="sm"
                onClick={() => {
                  setAway([...away, old]);
                  setSaid(`أُرشف نص «${old}». لا يُعرض على مريض جديد، وتبقى نسخه الموقّعة.`);
                  setOld(undefined);
                }}
              >
                أرشف هذا النص
              </Button>
            </div>
          )}
        </Ask>
      ) : null}
    </div>
  );
}
