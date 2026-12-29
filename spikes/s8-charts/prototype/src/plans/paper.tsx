// The offer on paper (A4): no diagnosis, no reason, a total for each currency and room to sign.
import {
  Button,
  Callout,
  Dialog,
  DialogContent,
  DocumentPreview,
  SegmentedControl,
} from '@shifa/ui';
import { useState } from 'react';
import { closes } from './frame.tsx';
import {
  counted,
  DOCTOR,
  full,
  type Item,
  money,
  net,
  PHASES,
  type Plan,
  totals,
} from './model.ts';

function Lines({ items }: { items: readonly Item[] }) {
  return (
    <tbody>
      {items.map((i) => (
        <tr key={i.id}>
          <td>{i.at}</td>
          <td>
            <b>{i.name}</b>
            {i.choice ? (i.recommended ? ' (الخيار المقترح)' : ' (خيار بديل)') : ''}
            <br />
            {i.place}
          </td>
          <td>{`${String(i.count)} × ${money(i.price, i.cur)}`}</td>
          <td>{net(i) < full(i) ? money(full(i) - net(i), i.cur) : ''}</td>
          <td>
            <bdi>{money(net(i), i.cur)}</bdi>
          </td>
        </tr>
      ))}
    </tbody>
  );
}
export function OfferPaper({ plan }: { plan: Plan }) {
  const live = plan.items.filter((i) => !['cancelled', 'impossible', 'declined'].includes(i.state));
  return (
    <article className="v-paper b2-paper">
      <header>
        <div>
          <b>مجمع النجار الطبي</b>
          <span>حلب، شارع النيل · 021 000 0000</span>
        </div>
        <div>
          <span>{DOCTOR}</span>
          <span>طبيبة أسنان</span>
        </div>
      </header>
      <h2>عرض خطة علاج</h2>
      {plan.state === 'expired' ? (
        <p className="b2-stamp">انتهى هذا العرض، ولا يصلح للقبول</p>
      ) : null}
      <p>
        {`المريض: مريض تجريبي · ملف 1042 · 42 سنة · رقم العرض ${plan.number ?? '—'} · التاريخ 29/12/2026`}
      </p>
      {PHASES.map((name, p) => {
        const of = live.filter((i) => i.phase === p);
        if (of.length === 0) return null;
        return (
          <section key={name}>
            <h3>{name}</h3>
            <table>
              <thead>
                <tr>
                  <th>السن</th>
                  <th>العلاج</th>
                  <th>العدد والسعر</th>
                  <th>الحسم</th>
                  <th>المبلغ</th>
                </tr>
              </thead>
              <Lines items={of} />
            </table>
          </section>
        );
      })}
      <div className="b2-paper-sums">
        {totals(counted(live)).map((s) => (
          <p key={s.cur}>
            المجموع: <b>{money(s.sum, s.cur)}</b>
          </p>
        ))}
        {live.some((i) => i.choice && !i.recommended) ? (
          <p>
            {`حُسب الخيار المقترح. البديل: ${live
              .filter((i) => i.choice && !i.recommended)
              .map((i) => `${i.name} ${money(full(i), i.cur)}`)
              .join('، ')}.`}
          </p>
        ) : null}
      </div>
      <p>
        <b>{`${plan.state === 'expired' ? 'كان العرض صالحًا' : 'العرض صالح'} حتى ${plan.until ?? '28/01/2027'}. `}</b>
        ما تقبله يبقى سعره كما هو حتى تنتهي الخطة. قد يتغير العلاج إذا ظهر في السن ما لم يُعرف قبل
        بدئه، ويخبرك الطبيب قبلها.
      </p>
      <div className="b2-paper-sign">
        <p>
          اسم المريض أو ولي أمره:
          <i />
        </p>
        <p>
          التوقيع:
          <i />
        </p>
        <p>
          التاريخ:
          <i />
        </p>
      </div>
      <footer>هذه الورقة عرض أسعار، وليست فاتورة ولا موافقة طبية. صفحة 1 من 1</footer>
    </article>
  );
}
export function PaperDialog({ plan, onClose }: { plan: Plan; onClose: () => void }) {
  const [grey, setGrey] = useState(false);
  const [issued, setIssued] = useState(plan.state !== 'offered');
  return (
    <Dialog open onOpenChange={closes(onClose)}>
      <DialogContent
        title="طباعة عرض الخطة"
        description="ورقة للمريض: المراحل والأسعار وآخر يوم. لا تذكر تشخيصًا."
        closeLabel="إغلاق"
        className="v-wide"
      >
        <div className="v-form">
          {issued ? (
            <Callout tone="success">
              صدرت هذه الورقة، وهي محفوظة كما هي في «المستندات». كل طباعة بعدها نسخة مكتوب عليها
              ذلك.
            </Callout>
          ) : null}
          <SegmentedControl
            aria-label="لون الطباعة"
            items={[
              { value: 'colour', label: 'ملوّن' },
              { value: 'grey', label: 'أبيض وأسود' },
            ]}
            value={grey ? 'grey' : 'colour'}
            onValueChange={(v) => {
              setGrey(v === 'grey');
            }}
          />
          <DocumentPreview label="ورقة عرض الخطة" size="a4" wide blackWhite={grey}>
            <OfferPaper plan={plan} />
          </DocumentPreview>
          <div className="v-acts v-foot">
            <Button
              variant="primary"
              startIcon="printer"
              onClick={() => {
                setIssued(true);
              }}
            >
              {issued ? 'اطبع نسخة أخرى' : 'أصدر واطبع'}
            </Button>
            {issued ? (
              <Button variant="ghost" onClick={onClose}>
                إغلاق
              </Button>
            ) : null}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
