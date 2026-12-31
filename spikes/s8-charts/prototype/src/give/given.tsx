// One paper of instructions that was given: its number, whether the paper came out, whether the app
// has it, and taking it back.
import { Badge, Button } from '@shifa/ui';
import { numbered } from '../plans/model.ts';

export const WRONG = 'أُعطيت لمريض آخر';
export interface Given {
  no: string;
  id: string;
  /** As it was called when it was given. */
  title: string;
  line: string;
  /** Asked for; came out, says the member; or not wanted. */
  print: 'asked' | 'out' | 'again' | 'none';
  /** `waits`: until the patient has an account. */
  app: 'has' | 'waits' | 'none';
  /** Cancelled, and why. */
  back?: string;
}
export function GivenRow({
  g,
  onRead,
  onPrint,
  onBack,
}: {
  g: Given;
  onRead: () => void;
  onPrint: (p: Given['print']) => void;
  onBack: () => void;
}) {
  return (
    <li className="b2-row" data-gone={g.back !== undefined}>
      <div className="b2-what">
        <b>{g.title}</b>
        <span className="text-caption text-text-muted">
          {`الرقم ${numbered(g.no)} · د. سمر العلي، اليوم 11:42`}
        </span>
        <span className="b2-tags">
          {g.back ? <Badge tone="warning">{`أُلغيت: ${g.back}`}</Badge> : null}
          {g.print === 'out' || g.print === 'again' ? <Badge>طُبعت</Badge> : null}
          {g.app === 'none' ? null : (
            <Badge tone={g.back || g.app === 'waits' ? 'neutral' : 'success'}>
              {g.app === 'waits'
                ? g.back
                  ? 'لن تصل إلى التطبيق'
                  : 'تنتظر حساب المريض'
                : g.back === undefined
                  ? 'في تطبيق المريض'
                  : g.back === WRONG
                    ? 'خرجت من التطبيق'
                    : 'في التطبيق، وعليها أنها ملغاة'}
            </Badge>
          )}
        </span>
      </div>
      <div className="v-acts">
        {(g.print === 'asked' || g.print === 'again') && !g.back ? (
          <>
            <span className="text-caption">هل خرجت الورقة؟</span>
            <Button
              size="sm"
              onClick={() => {
                onPrint('out');
              }}
            >
              خرجت
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                onPrint(g.print === 'again' ? 'out' : 'none');
              }}
            >
              لم تخرج
            </Button>
          </>
        ) : null}
        <Button size="sm" variant="ghost" onClick={onRead}>
          اقرأها
        </Button>
        {g.back ? null : (
          <>
            <Button
              size="sm"
              variant="ghost"
              startIcon="printer"
              onClick={() => {
                onPrint(g.print === 'out' || g.print === 'again' ? 'again' : 'asked');
              }}
            >
              {g.print === 'none' ? 'اطبعها' : 'اطبعها ثانية'}
            </Button>
            <Button size="sm" variant="ghost" onClick={onBack}>
              ألغها
            </Button>
          </>
        )}
      </div>
    </li>
  );
}
