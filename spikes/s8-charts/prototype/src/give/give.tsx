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
import { useState } from 'react';
import { Why } from '../canal/asks.tsx';
import { Box } from '../plans/ask.tsx';
import { Crumbs, Line, openCase, PatientHead } from '../plans/frame.tsx';
import { Sheet } from './sheet.tsx';
import { HANDOUTS, type Handout, handout } from './texts.ts';

export type GiveCase =
  | 'offer'
  | 'given'
  | 'hidden'
  | 'no-account'
  | 'app-off'
  | 'child'
  | 'offline'
  | 'late'
  | 'own'
  | 'back';
interface Given {
  id: string;
  line: string;
  print: boolean;
  app: boolean;
  /** Taken back, and why. */
  back?: string;
}
const OFFERED: Readonly<Partial<Record<GiveCase, readonly string[]>>> = {
  child: ['pull-child'],
  hidden: [],
};
/** The clinic's own text: one of its parts was left empty. */
const OWN: Handout = {
  ...handout('cut'),
  title: 'تعليمات العيادة بعد الجراحة',
  parts: { ...handout('cut').parts, call: [] },
};
const WHY_OF: Readonly<Record<string, string>> = {
  cut: 'لأن السن 38 قُلع اليوم جراحيًا',
  between: 'لأن سحب عصب السن 46 بدأ ولم يكتمل',
  'pull-child': 'لأن السن 85 قُلع اليوم',
};
const LINE = 'القطب ثلاث، وموعد إزالتها الثلاثاء 12/01/2027.';

function GivenRow({ g, onBack }: { g: Given; onBack: () => void }) {
  return (
    <li className="b2-row" data-gone={g.back !== undefined}>
      <div className="b2-what">
        <b>{handout(g.id).title}</b>
        <span className="text-caption text-text-muted">د. سمر العلي، اليوم 11:42</span>
        <span className="b2-tags">
          {g.back ? <Badge>{`سُحبت: ${g.back}`}</Badge> : null}
          {g.print ? <Badge tone={g.back ? 'neutral' : 'success'}>طُبعت</Badge> : null}
          {g.app && !g.back ? <Badge tone="success">في تطبيق المريض</Badge> : null}
          {g.app && g.back ? <Badge>خرجت من التطبيق</Badge> : null}
        </span>
      </div>
      {g.back ? null : (
        <div className="v-acts">
          <Button size="sm" startIcon="printer">
            اطبعها ثانية
          </Button>
          <Button size="sm" variant="ghost" onClick={onBack}>
            اسحبها
          </Button>
        </div>
      )}
    </li>
  );
}

export function Give({ id }: { id: GiveCase }) {
  const [offered, setOffered] = useState(OFFERED[id] ?? ['cut', 'between']);
  const [on, setOn] = useState<readonly string[]>(offered);
  const [see, setSee] = useState(offered[0] ?? '');
  const [lines, setLines] = useState<Readonly<Record<string, string>>>(
    id === 'child' ? {} : { cut: LINE },
  );
  const reach =
    id === 'no-account'
      ? 'المريض بلا حساب في التطبيق. تصله إن أنشأ حسابًا وربط ملفه، أو تُطبع الآن.'
      : id === 'app-off'
        ? 'أوقف صاحب العيادة إرسال التعليمات إلى التطبيق.'
        : undefined;
  const offline = id === 'offline';
  const [print, setPrint] = useState(true);
  const [app, setApp] = useState(reach === undefined);
  const [given, setGiven] = useState<readonly Given[]>(
    id === 'given' || id === 'back'
      ? [
          {
            id: 'cut',
            line: LINE,
            print: true,
            app: true,
            ...(id === 'back' ? { back: 'أُعطيت لمريض آخر' } : {}),
          },
        ]
      : [],
  );
  const [take, setTake] = useState<string>();
  const left = offered.filter((o) => !given.some((g) => g.id === o && !g.back));
  const chosen = left.filter((o) => on.includes(o));
  const own = id === 'own';
  const textOf = (o: string) => (own && o === 'cut' ? OWN : handout(o));
  const shown = see === '' ? (given[0]?.id ?? '') : see;
  const back = given.find((g) => g.id === shown)?.back !== undefined;
  const wasGiven = given.some((g) => g.id === shown && !g.back);
  const more = HANDOUTS.filter((h) => !offered.includes(h.id));
  const words =
    chosen.length === 0
      ? 'أعطِ المريض'
      : chosen.length === 1
        ? `أعطِ المريض «${textOf(chosen[0] ?? '').title}»`
        : `أعطِ المريض (${String(chosen.length)})`;
  return (
    <div className="v-visit">
      <Crumbs
        way={['دوري', id === 'child' ? 'طفل تجريبي' : 'مريض تجريبي', 'الزيارة', 'تعليمات للمريض']}
      />
      <PatientHead child={id === 'child'} />
      <h2 className="b2-title">تعليمات للمريض</h2>
      {offline ? (
        <Callout tone="warning" icon="wifi-slash" title="لا شبكة الآن">
          تُعطى التعليمات برقم من الخادم، فتحتاج شبكة. تبقى معروضة هنا حتى تعود، أو حتى التوقيع.
        </Callout>
      ) : null}
      {id === 'hidden' ? (
        <Callout title="نصوص شفاء لم تُفتح بعد">
          تنتظر مراجعة طبيب أسنان. إلى ذلك الحين يكتب صاحب العيادة أو طبيب الأسنان نصوص العيادة.
        </Callout>
      ) : null}
      {id === 'child' ? (
        <Callout title="المريض طفل">
          هذا نص الأطفال، وتصل التعليمات إلى تطبيق من يدير ملفه من أهله.
        </Callout>
      ) : null}
      <div className="b2-plan" data-last>
        <div className="b2-stack">
          {given.length > 0 ? (
            <Box title="أُعطيت اليوم">
              <ul className="b2-rows">
                {given.map((g, i) => (
                  <GivenRow
                    key={`${g.id}-${String(i)}`}
                    g={g}
                    onBack={() => {
                      setTake(g.id);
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
                          {own && o === 'cut' ? <Badge tone="info">نص العيادة</Badge> : null}
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-pressed={see === o}
                            onClick={() => {
                              setSee(o);
                            }}
                          >
                            اقرأها
                          </Button>
                        </span>
                      </div>
                      {own && o === 'cut' ? (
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
            {id === 'hidden' ? null : (
              <Menu
                onAction={(v) => {
                  setOffered([...offered, v]);
                  setOn([...on, v]);
                  setSee(v);
                }}
              >
                <MenuTrigger variant="ghost">تعليمات أخرى</MenuTrigger>
                <MenuContent>
                  {more.map((h) => (
                    <MenuItem key={h.id} value={h.id}>
                      {h.title}
                    </MenuItem>
                  ))}
                </MenuContent>
              </Menu>
            )}
          </Box>
        </div>
        <div className="b2-stack">
          {shown ? (
            <Box title={wasGiven ? 'كما أُعطيت' : 'كما تصل إلى المريض'}>
              <Sheet
                h={textOf(shown)}
                own={own && shown === 'cut'}
                line={
                  given.find((g) => g.id === shown && !g.back)?.line ?? lines[shown]?.trim() ?? ''
                }
                state={back ? 'back' : wasGiven ? 'given' : 'preview'}
              />
            </Box>
          ) : null}
        </div>
      </div>
      <section aria-label="إعطاء التعليمات" className="v-bar border-border-default bg-bg-surface">
        <Button
          variant="primary"
          size="lg"
          disabled={chosen.length === 0 || offline || (!print && !app)}
          onClick={() => {
            setGiven([
              ...given,
              ...chosen.map((o) => ({ id: o, line: lines[o]?.trim() ?? '', print, app })),
            ]);
            setSee(chosen[0] ?? '');
          }}
        >
          {words}
        </Button>
        <Checkbox checked={print} onCheckedChange={setPrint}>
          اطبعها
        </Checkbox>
        <Checkbox checked={app} disabled={reach !== undefined} onCheckedChange={setApp}>
          أظهرها في تطبيق المريض
        </Checkbox>
        <span className="text-caption text-text-muted">
          {offline
            ? 'تنتظر الشبكة.'
            : (reach ??
              (chosen.length === 0 && given.length > 0
                ? 'ما أُعطي لا يتغير نصه، ولو عُدّل نص العيادة بعده.'
                : !print && !app
                  ? 'اختر الطباعة أو التطبيق.'
                  : 'لا يُعطى شيء وحده. لا يذكر إشعار التطبيق أي علاج.'))}
        </span>
      </section>
      {take ? (
        <Why
          title={`سحب «${handout(take).title}»؟`}
          text="تخرج من تطبيق المريض فورًا. ما طُبع يبقى معه، ويبقى مسجّلًا أنها أُعطيت ثم سُحبت."
          ok="اسحبها"
          danger
          offered={['أُعطيت لمريض آخر', 'ليست لهذا العلاج']}
          onOk={(why) => {
            setGiven(given.map((g) => (g.id === take ? { ...g, back: why } : g)));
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
