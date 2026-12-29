// The account of a plan.
import { Badge, Button, Callout, Tab, TabList, TabPanel, Tabs } from '@shifa/ui';
import { INVOICES } from './agreement-numbers.ts';
import { Box } from './ask.tsx';
import { Crumbs, Line, openCase, PatientHead } from './frame.tsx';
import { type Cur, money } from './model.ts';

const SIDES = [
  {
    cur: 'USD' as Cur,
    agreed: 618,
    done: 60,
    charged: 618,
    paid: 418,
    left: 200,
    ahead: 358,
    late: '100 دولار منذ 05/04/2027',
  },
  {
    cur: 'TRY' as Cur,
    agreed: 1600,
    done: 1600,
    charged: 1600,
    paid: 1600,
    left: 0,
    ahead: 0,
    late: '',
  },
];
/** What the plan costs, what is done of it, and what was paid. */
export function Account({ id }: { id: 'usual' | 'late' | 'empty' }) {
  return (
    <div className="v-visit">
      <Crumbs way={['المرضى', 'مريض تجريبي', 'خطة العلاج']} />
      <PatientHead
        alerts={false}
        {...(id === 'late' ? { late: 'قسط متأخر: 100 دولار منذ 05/04/2027' } : {})}
      />
      <Tabs defaultValue="money">
        <div className="v-tabs">
          <TabList aria-label="أقسام الخطة">
            <Tab value="work">العلاجات</Tab>
            <Tab value="money">الحساب</Tab>
          </TabList>
        </div>
        <TabPanel value="work" className="pt-0">
          <p className="text-caption text-text-muted">كما في المجموعة الأولى من الرسوم.</p>
        </TabPanel>
        <TabPanel value="money" className="pt-0">
          <div className="b2-stack">
            {SIDES.map((s) => {
              const none = id === 'empty';
              const rows = [
                ['المتفق عليه', money(s.agreed, s.cur)],
                ['قيمة ما أُنجز', money(none ? 0 : s.done, s.cur)],
                ['صدرت به فواتير', money(none ? 0 : s.charged, s.cur)],
                ['دُفع', money(none ? 0 : s.paid, s.cur)],
                ['بقي على المريض', money(none ? 0 : s.left, s.cur)],
              ] as const;
              return (
                <Box
                  key={s.cur}
                  title={s.cur === 'USD' ? 'بالدولار' : 'بالليرة التركية'}
                  end={
                    id === 'late' && s.late ? (
                      <Badge tone="danger">متأخر</Badge>
                    ) : !none && s.left === 0 ? (
                      <Badge tone="success">مدفوع كله</Badge>
                    ) : undefined
                  }
                >
                  <dl className="b2-account">
                    {rows.map(([k, v], i) => (
                      <div key={k} data-strong={i === 4}>
                        <dt>{k}</dt>
                        <dd>
                          <bdi>{v}</bdi>
                        </dd>
                      </div>
                    ))}
                  </dl>
                  {!none && s.ahead > 0 ? (
                    <Line icon="info">
                      {`مدفوع مقدمًا ${money(s.ahead, s.cur)}: دفعها المريض عن علاج لم يُنجز بعد.`}
                    </Line>
                  ) : null}
                </Box>
              );
            })}
            {id === 'empty' ? (
              <Callout title="لا فاتورة لهذه الخطة بعد">
                يُحسب كل علاج يوم يُنجز. إن أراد المريض التقسيط فاعقد اتفاقًا على الخطة كلها.
              </Callout>
            ) : (
              <Box title="فواتير هذه الخطة">
                <ul className="b2-rows">
                  <li className="b2-row">
                    <span className="b2-what">
                      <b>{`${INVOICES.USD} · 618 دولار`}</b>
                      <span className="text-caption text-text-muted">
                        {`اتفاق تقسيط، خطة العلاج، 05/01/2027 · ${id === 'late' ? 'قسط متأخر منذ' : 'القسط التالي'} 05/04/2027`}
                      </span>
                    </span>
                    <Button size="sm">افتحها</Button>
                  </li>
                  <li className="b2-row">
                    <span className="b2-what">
                      <b>{`${INVOICES.TRY} · 1,600 ل.ت`}</b>
                      <span className="text-caption text-text-muted">
                        اتفاق تقسيط، خطة العلاج، 05/01/2027 · مدفوعة
                      </span>
                    </span>
                    <Button size="sm">افتحها</Button>
                  </li>
                </ul>
              </Box>
            )}
            <div className="v-acts">
              {id === 'empty' ? (
                <Button
                  variant="primary"
                  startIcon="wallet-money"
                  onClick={() => {
                    openCase('agree');
                  }}
                >
                  اتفاق تقسيط
                </Button>
              ) : (
                <>
                  <Button variant="primary" startIcon="wallet-money">
                    سجّل دفعة
                  </Button>
                  <Button
                    onClick={() => {
                      openCase('stop');
                    }}
                  >
                    أوقف الخطة أو أخرج علاجًا
                  </Button>
                </>
              )}
            </div>
          </div>
        </TabPanel>
      </Tabs>
    </div>
  );
}
