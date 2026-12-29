// The other plans of the patient, the open ones first.
import { Badge, Button, Dialog, DialogContent } from '@shifa/ui';
import { useState } from 'react';
import { closes } from './frame.tsx';
import { PLAN_WORD, type PlanState } from './model.ts';

const PLANS_OF: readonly { name: string; line: string; state: PlanState }[] = [
  { name: 'خطة الفم كله', line: 'د. سمر العلي · 6 علاجات · المفتوحة الآن', state: 'part' },
  { name: 'تبييض', line: 'د. سمر العلي · علاج واحد', state: 'draft' },
  { name: 'علاج السن 26', line: 'د. كريم الأحمد · أُنجزت 14/03/2026', state: 'completed' },
];
export function OtherPlans({ drafts = true }: { drafts?: boolean }) {
  const list = PLANS_OF.filter((p) => drafts || p.state !== 'draft');
  const [open, setOpen] = useState(false);
  const close = () => {
    setOpen(false);
  };
  return (
    <>
      <Button
        size="sm"
        startIcon="list"
        onClick={() => {
          setOpen(true);
        }}
      >
        {`خطط المريض (${String(list.length)})`}
      </Button>
      {open ? (
        <Dialog open onOpenChange={closes(close)}>
          <DialogContent title="خطط المريض" description="المفتوحة أولًا." closeLabel="إغلاق">
            <ul className="b2-rows">
              {list.map((p) => (
                <li key={p.name} className="b2-row">
                  <div className="b2-what">
                    <b>{p.name}</b>
                    <span className="text-caption text-text-muted">{p.line}</span>
                  </div>
                  <Badge tone={PLAN_WORD[p.state][1]}>{PLAN_WORD[p.state][0]}</Badge>
                  <Button size="sm" onClick={close}>
                    افتحها
                  </Button>
                </li>
              ))}
            </ul>
          </DialogContent>
        </Dialog>
      ) : null}
    </>
  );
}
