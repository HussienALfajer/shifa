// Naming the canals that were found, and how the treatment stands when it is not simply open.
import { Button, Callout, Input, ToggleChip } from '@shifa/ui';
import { type ReactNode, useState } from 'react';
import { ToGive } from './later.tsx';
import { CANALS, latin, live, OFFERED, PHASE, type Work } from './model.ts';

export function Adding({ work, onAdd }: { work: Work; onAdd: (name: string) => void }) {
  const [other, setOther] = useState<string>();
  const free = OFFERED.filter((n) => !live(work).some((c) => c.name === n));
  const none = live(work).length === 0;
  return (
    <div className="c-stack k-add">
      <div role="group" aria-label="أضف قناة" className="c-field">
        <span className="text-caption text-text-muted">
          {none ? 'اضغط كل قناة وجدتها' : 'وجدت قناة أخرى؟'}
        </span>
        <div className="c-says">
          {free.map((n) => (
            <ToggleChip
              key={n}
              icon="plus"
              onClick={() => {
                onAdd(n);
              }}
            >
              {`${CANALS[n] ?? ''} · ${latin(n)}`}
            </ToggleChip>
          ))}
          <ToggleChip
            pressed={other !== undefined}
            onClick={() => {
              setOther(other === undefined ? '' : undefined);
            }}
          >
            اسم آخر
          </ToggleChip>
        </div>
      </div>
      {other === undefined ? null : (
        <div className="c-inline">
          <div className="c-short">
            <Input label="اسم القناة" maxLength={40} value={other} onValueChange={setOther} />
          </div>
          <Button
            disabled={other.trim() === '' || work.canals.some((c) => c.name === other.trim())}
            onClick={() => {
              onAdd(other.trim());
              setOther(undefined);
            }}
          >
            أضفها
          </Button>
        </div>
      )}
    </div>
  );
}

/** How the treatment stands, when it is anything but open. */
export function Stands({ work, act }: { work: Work; act: ReactNode }) {
  const { phase, stop, why } = work;
  if (phase === 'open' || phase === 'none') return null;
  if (phase === 'finished')
    return (
      <Callout tone="success" title="اكتمل سحب العصب اليوم" action={<ToGive to="give-canal" />}>
        ما زلت تستطيع إكمال قيمه أو التراجع حتى توقّع الزيارة. إن بقي على السن تاج في الخطة فهو
        العلاج التالي.
      </Callout>
    );
  const text: Readonly<Record<Exclude<typeof phase, 'none' | 'open' | 'finished'>, string>> = {
    stopped: `السبب: ${stop?.why ?? ''}. ما بقي على السن: ${stop?.left ?? ''}. ما زال يظهر «بدأ ولم يكتمل».`,
    unfinished:
      'سُجّل مكتملًا ووُقّعت الزيارة، ثم تبيّن بعدها أنه خطأ. إن تابعته بقيت قنواته وموافقته وسطره في الفاتورة كما هي، ولا يُحسب مرة ثانية.',
    pull: 'خُطّط لقلع هذا السن، فتوقفت خطته. إن أُلغي القلع عاد العلاج مفتوحًا وحده.',
    over: 'قُلع السن في 05/01/2027 قبل أن يكتمل سحب عصبه. يبقى ما كُتب للقراءة.',
    mistake: `ليس لهذا السن علاج مفتوح. السبب: ${why ?? ''}. يبقى مقروءًا في تاريخ السن.`,
  };
  return (
    <Callout
      tone={['over', 'mistake'].includes(phase) ? 'info' : 'warning'}
      title={PHASE[phase][0]}
      action={act}
    >
      {text[phase]}
    </Callout>
  );
}
