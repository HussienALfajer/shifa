// «تعليمات للمريض» in the visit: what is offered after today's work, read as the patient will read it,
// then given by one press, on paper and in the app. Nothing is given by itself.
import {
  Badge,
  Button,
  Callout,
  Checkbox,
  EmptyState,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  Textarea,
} from '@shifa/ui';
import { useRef, useState } from 'react';
import { Why } from '../canal/asks.tsx';
import { Box } from '../plans/ask.tsx';
import { Crumbs, Line, openCase, PatientHead } from '../plans/frame.tsx';
import { type Given, GivenRow, WRONG } from './given.tsx';
import { CHILD, Sheet, WHO } from './sheet.tsx';
import { HANDOUTS, type Handout, handout } from './texts.ts';

export type GiveCase =
  | 'offer'
  | 'given'
  | 'hidden'
  | 'no-account'
  | 'app-off'
  | 'child'
  | 'offline'
  | 'failed'
  | 'own'
  | 'back'
  | 'cancelled'
  | 'cut'
  | 'between'
  | 'canal';
const OFFERED: Readonly<Partial<Record<GiveCase, readonly string[]>>> = {
  child: ['pull-child'],
  hidden: [],
  cut: ['cut'],
  between: ['between'],
  canal: ['canal'],
};
/** The clinic's own text: one of its parts was left empty. */
const OWN: Handout = {
  ...handout('cut'),
  title: 'تعليمات العيادة بعد الجراحة',
  parts: { ...handout('cut').parts, call: [] },
};
/** A text the clinic added itself. */
const ADDED: Handout = {
  id: 'own-1',
  title: 'بعد تركيب طقم جديد',
  of: '',
  parts: {
    normal: ['لعاب أكثر من المعتاد في الأيام الأولى.'],
    do: ['تنظيف الطقم كل يوم خارج الفم.'],
    avoid: ['لا نوم بالطقم.'],
    call: ['جرح في اللثة تحت الطقم.'],
  },
};
const WHY_OF: Readonly<Record<string, string>> = {
  cut: 'لأن السن 38 قُلع اليوم جراحيًا',
  canal: 'لأن سحب عصب السن 46 اكتمل اليوم',
  between: 'لأن سحب عصب السن 46 بدأ ولم يكتمل',
  'pull-child': 'لأن السن 85 قُلع اليوم',
};
/** Where the page was opened from. */
const BACK: Readonly<Partial<Record<GiveCase, string>>> = {
  cut: 'surgery-done',
  between: 'canal-work',
  canal: 'canal-done',
  child: 'rx-child',
};
const LINE = 'القطب ثلاث، وموعد إزالتها الثلاثاء 12/01/2027.';

export function Give({ id }: { id: GiveCase }) {
  const child = id === 'child';
  const own = id === 'own';
  const who = child ? CHILD : WHO;
  const textOf = (o: string) => (o === ADDED.id ? ADDED : own && o === 'cut' ? OWN : handout(o));
  const mine = (o: string) => o === ADDED.id || (own && o === 'cut');
  const before = (['given', 'back', 'cancelled'] as readonly GiveCase[]).includes(id);
  const [given, setGiven] = useState<readonly Given[]>(
    before
      ? [
          {
            no: '2027-000031',
            id: id === 'cancelled' ? 'between' : 'cut',
            title: handout(id === 'cancelled' ? 'between' : 'cut').title,
            line: id === 'cancelled' ? '' : LINE,
            print: 'out',
            app: 'has',
            ...(id === 'back' ? { back: WRONG } : {}),
            ...(id === 'cancelled' ? { back: 'ليست لهذا العلاج' } : {}),
          },
        ]
      : [],
  );
  const [offered, setOffered] = useState(
    (OFFERED[id] ?? ['cut', 'between']).filter((o) => id !== 'back' || o !== 'cut'),
  );
  const [on, setOn] = useState<readonly string[]>(
    offered.filter((o) => id !== 'cancelled' || o !== 'between'),
  );
  /** A paper that was given, by its number, or a text that may be. */
  const [see, setSee] = useState(before ? '2027-000031' : (offered[0] ?? ''));
  const [lines, setLines] = useState<Readonly<Record<string, string>>>(child ? {} : { cut: LINE });
  const [print, setPrint] = useState(true);
  const [app, setApp] = useState(id !== 'app-off');
  const [take, setTake] = useState<Given>();
  const [failed, setFailed] = useState(id === 'failed');
  const paper = useRef<HTMLDivElement>(null);
  const read = (v: string) => {
    setSee(v);
    paper.current?.scrollIntoView({ block: 'nearest' });
  };
  const offline = id === 'offline';
  const left = offered.filter((o) => !given.some((g) => g.id === o && !g.back));
  const chosen = left.filter((o) => on.includes(o));
  const shown = given.find((g) => g.no === see);
  const more = [...HANDOUTS, ADDED].filter((h) => !offered.includes(h.id));
  const one = chosen[0];
  const wrong = given.find((g) => g.back === WRONG);
  return (
    <div className="v-visit">
      <Crumbs way={['دوري', who.name, 'الزيارة', 'تعليمات للمريض']} />
      <PatientHead child={child} />
      <div className="b2-between">
        <h2 className="b2-title">تعليمات للمريض</h2>
        <Button
          variant="ghost"
          startIcon="arrow-back"
          onClick={() => {
            openCase(BACK[id] ?? 'give-sign');
          }}
        >
          رجوع إلى الزيارة
        </Button>
      </div>
      {offline ? (
        <Callout tone="warning" icon="wifi-slash" title="لا شبكة الآن">
          تُعطى التعليمات برقم من الخادم، فتحتاج شبكة. تبقى معروضة هنا حتى تعود.
        </Callout>
      ) : null}
      {failed ? (
        <Callout tone="danger" title="لم تُعطَ التعليمات">
          لم يصل الطلب إلى الخادم. ما كتبته باقٍ هنا، ولم يصل شيء إلى المريض. اضغط «أعطِ المريض»
          ثانية: لا تُعطى مرتين.
        </Callout>
      ) : null}
      {id === 'hidden' ? (
        <Callout title="نصوص شفاء لم تُفتح بعد">
          تنتظر مراجعة طبيب أسنان. إلى ذلك الحين يكتب صاحب العيادة أو طبيب الأسنان نصوص العيادة.
        </Callout>
      ) : null}
      {child ? (
        <Callout title="المريض طفل">
          هذا نص الأطفال، وتصل التعليمات إلى تطبيق من يدير ملفه من أهله.
        </Callout>
      ) : null}
      {wrong ? (
        <Callout
          tone="warning"
          title={
            wrong.app === 'has' ? 'خرجت الورقة من تطبيق هذا المريض' : 'أُلغيت الورقة لهذا المريض'
          }
        >
          {`${wrong.print === 'none' ? '' : 'ما طُبع منها يطلبه الاستقبال من المريض. '}لإعطائها لصاحبها افتح زيارته هو.`}
        </Callout>
      ) : null}
      <div className="b2-plan" data-last>
        <div className="b2-stack">
          {given.length > 0 ? (
            <Box title="أُعطيت اليوم">
              <ul className="b2-rows">
                {given.map((g) => (
                  <GivenRow
                    key={g.no}
                    g={g}
                    onRead={() => {
                      read(g.no);
                    }}
                    onPrint={(p) => {
                      setGiven(given.map((x) => (x.no === g.no ? { ...x, print: p } : x)));
                    }}
                    onBack={() => {
                      setTake(g);
                    }}
                  />
                ))}
              </ul>
            </Box>
          ) : null}
          <Box title={given.length > 0 ? 'لم تُعطَ بعد' : 'تناسب عمل اليوم'}>
            {left.length === 0 ? (
              <EmptyState
                icon="file-text"
                title={id === 'hidden' ? 'لا نص يناسب عمل اليوم' : 'لا تعليمات أخرى لعمل اليوم'}
                {...(id === 'hidden'
                  ? {
                      description: 'اكتب نص العيادة مرة واحدة، فيُعرض بعد كل عمل مثله.',
                      action: (
                        <Button
                          onClick={() => {
                            openCase('own-texts-edit');
                          }}
                        >
                          اكتب نص العيادة
                        </Button>
                      ),
                    }
                  : {})}
              />
            ) : (
              <ul className="c-rows">
                {left.map((o) => {
                  const h = textOf(o);
                  return (
                    <li key={o} className="c-row">
                      <div className="b2-between">
                        <Checkbox
                          checked={on.includes(o)}
                          onCheckedChange={(yes) => {
                            setOn(yes ? [...on, o] : on.filter((x) => x !== o));
                            if (yes) setSee(o);
                          }}
                          description={WHY_OF[o] ?? 'أضفتها أنت'}
                        >
                          {h.title}
                        </Checkbox>
                        <span className="v-acts">
                          {mine(o) ? <Badge tone="info">نص العيادة</Badge> : null}
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              read(o);
                            }}
                          >
                            اقرأها
                          </Button>
                        </span>
                      </div>
                      {h.parts.call.length === 0 ? (
                        <Line icon="warning" tone="warn">
                          لا يقول هذا النص متى يُتصل بالعيادة. أكمله في نصوص العيادة، أو اكتبه في
                          كلمتك.
                        </Line>
                      ) : null}
                      {on.includes(o) ? (
                        <Textarea
                          label={`كلمة منك لهذا المريض، مع «${h.title}»`}
                          rows={2}
                          maxLength={500}
                          value={lines[o] ?? ''}
                          onValueChange={(v) => {
                            setLines({ ...lines, [o]: v });
                          }}
                        />
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
            <Menu
              onAction={(v) => {
                setOffered([...offered, v]);
                setOn([...on, v]);
                setSee(v);
              }}
            >
              <MenuTrigger variant="ghost">تعليمات أخرى</MenuTrigger>
              <MenuContent>
                {(id === 'hidden' ? [ADDED] : more).map((h) => (
                  <MenuItem key={h.id} value={h.id}>
                    {mine(h.id) ? `${h.title} (نص العيادة)` : h.title}
                  </MenuItem>
                ))}
              </MenuContent>
            </Menu>
          </Box>
        </div>
        <div className="b2-stack" ref={paper}>
          {shown ? (
            <Box title={shown.back ? 'كما كانت قبل إلغائها' : 'كما أُعطيت'}>
              <Sheet
                h={textOf(shown.id)}
                own={mine(shown.id)}
                version={mine(shown.id) ? 2 : 1}
                who={who}
                number={shown.no}
                line={shown.line}
                state={shown.back ? 'back' : 'given'}
              />
            </Box>
          ) : see === '' || !left.includes(see) ? null : (
            <Box title="كما تصل إلى المريض">
              <Sheet
                h={textOf(see)}
                own={mine(see)}
                version={mine(see) ? 2 : 1}
                who={who}
                line={lines[see]?.trim() ?? ''}
                state="preview"
              />
            </Box>
          )}
        </div>
      </div>
      <section
        aria-label="إعطاء التعليمات"
        className="v-bar g-bar border-border-default bg-bg-surface"
      >
        <Button
          variant="primary"
          size="lg"
          disabled={chosen.length === 0 || offline || (!print && !app)}
          onClick={() => {
            const next = chosen.map(
              (o, i): Given => ({
                no: `2027-0000${String(31 + given.length + i)}`,
                id: o,
                title: textOf(o).title,
                line: lines[o]?.trim() ?? '',
                print: print ? 'asked' : 'none',
                app: !app ? 'none' : id === 'no-account' ? 'waits' : 'has',
              }),
            );
            setGiven([...given, ...next]);
            setSee(next[0]?.no ?? '');
            setFailed(false);
          }}
        >
          {chosen.length === 1 && one
            ? `أعطِ المريض «${textOf(one).title}»`
            : chosen.length > 1
              ? `أعطِ المريض (${String(chosen.length)})`
              : 'أعطِ المريض'}
        </Button>
        <Checkbox checked={print} onCheckedChange={setPrint}>
          اطبعها
        </Checkbox>
        <Checkbox checked={app} disabled={id === 'app-off'} onCheckedChange={setApp}>
          أظهرها في تطبيق المريض
        </Checkbox>
        <span className="text-caption text-text-muted">
          {offline
            ? 'تنتظر الشبكة.'
            : id === 'app-off'
              ? 'أوقف صاحب العيادة إرسال التعليمات إلى التطبيق.'
              : id === 'no-account' && app
                ? 'المريض بلا حساب: تنتظره في التطبيق حتى يربط حسابه بملفه، فاطبعها له الآن.'
                : !print && !app
                  ? 'اختر الطباعة أو التطبيق.'
                  : 'لا يُعطى شيء وحده. لا يذكر إشعار التطبيق أي علاج.'}
        </span>
      </section>
      {take ? (
        <Why
          title={`إلغاء «${take.title}»؟`}
          text="إن أُعطيت لمريض آخر خرجت من تطبيق هذا المريض فورًا. ولسبب آخر تبقى عنده وعليها أنها ملغاة. وما طُبع يطلبه الاستقبال منه."
          ok="ألغها"
          danger
          offered={[WRONG, 'ليست لهذا العلاج']}
          onOk={(why) => {
            setGiven(given.map((g) => (g.no === take.no ? { ...g, back: why } : g)));
            // Never offered again by itself: neither to this patient by mistake, nor with old words.
            setOn(on.filter((x) => x !== take.id));
            setLines({ ...lines, [take.id]: '' });
            if (why === WRONG) setOffered(offered.filter((x) => x !== take.id));
            setSee(take.no);
            setTake(undefined);
          }}
          onClose={() => {
            setTake(undefined);
          }}
        />
      ) : null}
    </div>
  );
}
