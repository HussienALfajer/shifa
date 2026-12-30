// «نصوص التعليمات» of a clinic: its own texts, which one each treatment offers, and reading Shifa's.
import { Badge, Button, Callout, Input, Select, Textarea } from '@shifa/ui';
import { useState } from 'react';
import { Ask, Box } from '../plans/ask.tsx';
import { Crumbs, Line } from '../plans/frame.tsx';
import { Sheet } from './sheet.tsx';
import { HANDOUTS, type Handout, handout, PARTS, type Part } from './texts.ts';

const lines = (v: string) =>
  v
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
const LINK = /https?:|www\.|\.(com|net|org|sy)\b/i;
type Words = Readonly<Record<Part, string>>;
const EMPTY: Words = { normal: '', do: '', avoid: '', call: '' };
const wordsOf = (h: Handout): Words => ({
  normal: h.parts.normal.join('\n'),
  do: h.parts.do.join('\n'),
  avoid: h.parts.avoid.join('\n'),
  call: h.parts.call.join('\n'),
});

function Editor({
  base,
  name,
  start,
  next,
  onSave,
  onClose,
}: {
  /** Shifa's text of the same name, where there is one. */
  base: Handout | undefined;
  /** What it is called now. */
  name: string;
  start: Words;
  next: number;
  onSave: (title: string, parts: Words) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(name);
  const [leaving, setLeaving] = useState(false);
  const [parts, setParts] = useState<Words>(start);
  const [see, setSee] = useState(false);
  const empty = PARTS.filter(([id]) => parts[id].trim() === '').map(([, name]) => name);
  const linked = PARTS.some(([id]) => LINK.test(parts[id])) || LINK.test(title);
  const none = empty.length === PARTS.length;
  const changed = title !== name || PARTS.some(([id]) => parts[id] !== start[id]);
  const close = () => {
    if (changed) setLeaving(true);
    else onClose();
  };
  return (
    <Ask
      title={name ? `نص العيادة: ${name}` : 'نص جديد للعيادة'}
      text={
        next > 1
          ? `يُحفظ كنسخة ${String(next)}. ما أُعطي من قبل يبقى على نصه.`
          : 'كلام بسيط يفهمه المريض وحده في الليل.'
      }
      wide
      ok={next > 1 ? `احفظ النسخة ${String(next)}` : 'احفظ النص'}
      off={title.trim() === '' || none || linked}
      onOk={() => {
        onSave(title.trim(), parts);
      }}
      onClose={close}
    >
      {leaving ? (
        <Callout
          tone="warning"
          title="كتبت شيئًا ولم تحفظه"
          action={
            <span className="v-acts">
              <Button
                size="sm"
                onClick={() => {
                  setLeaving(false);
                }}
              >
                أكمل الكتابة
              </Button>
              <Button size="sm" variant="ghost" onClick={onClose}>
                اخرج دون حفظ
              </Button>
            </span>
          }
        >
          الخروج الآن يمحو ما كتبته في هذه النافذة.
        </Callout>
      ) : null}
      <Callout tone="warning" title="لا تراجع شفاء نص العيادة">
        ما فيه على مسؤولية العيادة. يُضاف إليه هاتف العيادة فقط: اكتب أنت متى يُذهب إلى الإسعاف، وألا
        يوقف المريض دواءً وصفه طبيب آخر.
      </Callout>
      {see ? (
        <Sheet
          h={{
            id: base?.id ?? 'own',
            title: title || 'دون عنوان',
            of: '',
            parts: {
              normal: lines(parts.normal),
              do: lines(parts.do),
              avoid: lines(parts.avoid),
              call: lines(parts.call),
            },
          }}
          line=""
          own
          version={next}
          state="sample"
        />
      ) : (
        <>
          <Input label="العنوان" required maxLength={80} value={title} onValueChange={setTitle} />
          {PARTS.map(([id, name]) => (
            <Textarea
              key={id}
              label={name}
              rows={3}
              maxLength={1000}
              hint="كل نقطة في سطر."
              value={parts[id]}
              onValueChange={(v) => {
                setParts({ ...parts, [id]: v });
              }}
            />
          ))}
        </>
      )}
      {linked ? (
        <Line icon="warning" tone="warn">
          احذف الرابط: لا تُقبل الروابط في نص يصل إلى المريض.
        </Line>
      ) : null}
      {empty.length > 0 && !none ? (
        <Line icon="warning" tone="warn">
          {`فارغ: ${empty.join('، ')}. يمكنك الحفظ، ولن يظهر للمريض ما بقي فارغًا.`}
        </Line>
      ) : null}
      <div>
        <Button
          size="sm"
          startIcon={see ? 'pencil' : 'eye'}
          onClick={() => {
            setSee(!see);
          }}
        >
          {see ? 'عد إلى الكتابة' : 'كما يقرؤها المريض'}
        </Button>
      </div>
    </Ask>
  );
}

interface Own {
  title: string;
  parts: Words;
  version: number;
  away?: true;
}
const TREATMENTS = [
  ['قلع بسيط', 'pull'],
  ['قلع جراحي', 'cut'],
  ['قلع سن لبني', 'pull-child'],
  ['معالجة لبّية لرحى', 'canal'],
  ['تنظيف عميق للثة', 'gum'],
  ['تبييض', 'white'],
  ['تاج زيركون', 'none'],
] as const;

export function OwnTexts({ id }: { id: 'usual' | 'ready' | 'edit' | 'treatments' }) {
  const ready = id === 'ready' || id === 'treatments';
  const [own, setOwn] = useState<Readonly<Record<string, Own>>>({
    cut: {
      title: handout('cut').title,
      parts: { ...wordsOf(handout('cut')), call: '' },
      version: 2,
    },
  });
  const [edit, setEdit] = useState<string | undefined>(id === 'edit' ? 'cut' : undefined);
  const [read, setRead] = useState<string>();
  const [said, setSaid] = useState('');
  const [map, setMap] = useState<Readonly<Record<string, string>>>(Object.fromEntries(TREATMENTS));
  const mine = Object.entries(own).filter(([k]) => !HANDOUTS.some((h) => h.id === k));
  const rows = [
    ...HANDOUTS.map((h) => ({ id: h.id, title: own[h.id]?.title ?? h.title, shifa: true })),
    ...mine.map(([k, o]) => ({ id: k, title: o.title, shifa: false })),
  ];
  const old = edit ? own[edit] : undefined;
  return (
    <div className="v-visit">
      <Crumbs way={['الإعدادات', 'نصوص التعليمات']} />
      <div className="b2-between">
        <h1 className="b2-title">نصوص التعليمات</h1>
        <Button
          startIcon="plus"
          onClick={() => {
            setEdit(`own-${String(mine.length + 1)}`);
          }}
        >
          نص جديد
        </Button>
      </div>
      <p className="text-caption text-text-muted">
        ما يأخذه المريض معه بعد العلاج. نص العيادة، إن وُجد، يُعرض قبل نص شفاء.
      </p>
      {ready ? null : (
        <Callout title="نصوص شفاء لم تُفتح بعد">
          تنتظر مراجعة طبيب أسنان. إلى ذلك الحين يكتب صاحب العيادة أو طبيب الأسنان نصه.
        </Callout>
      )}
      {said ? (
        <div role="status">
          <Line icon="check" tone="good">
            {said}
          </Line>
        </div>
      ) : null}
      <ul className="b2-rows b2-boxed bg-bg-surface border-border-default">
        {rows.map((r) => {
          const o = own[r.id];
          const has = o !== undefined && !o.away;
          const blank = has && o.parts.call.trim() === '';
          return (
            <li key={r.id} className="b2-row">
              <div className="b2-what">
                <b>{r.title}</b>
                <span className="b2-tags">
                  {has ? (
                    <Badge tone="success">{`نص العيادة، نسخة ${String(o.version)}`}</Badge>
                  ) : ready && r.shifa ? (
                    <Badge tone="info">نص شفاء، راجعه طبيب أسنان</Badge>
                  ) : (
                    <Badge tone="warning">لا نص</Badge>
                  )}
                  {o?.away ? <Badge>نص العيادة مؤرشف</Badge> : null}
                  {blank ? <Badge tone="warning">لا يقول متى يُتصل بالعيادة</Badge> : null}
                </span>
              </div>
              <div className="v-acts">
                {ready && r.shifa ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setRead(r.id);
                    }}
                  >
                    اقرأ نص شفاء
                  </Button>
                ) : null}
                {has ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setOwn({ ...own, [r.id]: { ...o, away: true } });
                      setSaid(`أُرشف نص العيادة «${r.title}». لا يُعرض بعد الآن، ويبقى ما أُعطي منه.`);
                    }}
                  >
                    أرشفه
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  onClick={() => {
                    setEdit(r.id);
                  }}
                >
                  {has ? 'عدّله' : 'اكتب نص العيادة'}
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      <Box title="أي تعليمات تُعرض بعد كل علاج؟">
        <p className="text-caption text-text-muted">
          اقترحتها شفاء، ويغيّرها صاحب العيادة. لا تُعطى وحدها: يقرؤها الطبيب ثم يضغط.
        </p>
        <ul className="b2-rows">
          {TREATMENTS.map(([name]) => (
            <li key={name} className="b2-row">
              <div className="b2-what">
                <b>{name}</b>
              </div>
              <div className="g-pick">
                <Select
                  label="يُعرض بعده"
                  items={[
                    ...rows.map((r) => ({ value: r.id, label: r.title })),
                    { value: 'none', label: 'دون تعليمات' },
                  ]}
                  value={map[name] ?? 'none'}
                  onValueChange={(v) => {
                    setMap({ ...map, [name]: v ?? 'none' });
                    setSaid(`حُفظ اختيارك لعلاج «${name}».`);
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      </Box>
      {read ? (
        <Ask
          title="نص شفاء"
          wide
          no="إغلاق"
          onClose={() => {
            setRead(undefined);
          }}
        >
          <Sheet h={handout(read)} line="" state="sample" />
        </Ask>
      ) : null}
      {edit ? (
        <Editor
          base={HANDOUTS.find((h) => h.id === edit)}
          name={old?.title ?? HANDOUTS.find((h) => h.id === edit)?.title ?? ''}
          start={old?.parts ?? EMPTY}
          next={(old?.version ?? 0) + 1}
          onSave={(title, parts) => {
            const version = (old?.version ?? 0) + 1;
            setOwn({ ...own, [edit]: { title, parts, version } });
            setSaid(`حُفظ نص «${title}»، نسخة ${String(version)}. يُعرض على الأطباء من الآن.`);
            setEdit(undefined);
          }}
          onClose={() => {
            setEdit(undefined);
          }}
        />
      ) : null}
    </div>
  );
}
