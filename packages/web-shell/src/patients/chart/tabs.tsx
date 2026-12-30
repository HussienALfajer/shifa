// The tabs of «ملف المريض» (slice A-07-13; `A07Chart`, approved 2026-12-16): «البيانات» as A-03 drew
// it, «السجل السريري», «التاريخ المرضي» and «الملفات» (A-07; who attaches without reading sees their
// own files there), «المواعيد» (A-04), «الفواتير» (A-06). The open tab is in the address (`?tab=`),
// so a link leads to it. A doctor and an assistant open on the clinical record, the rest on the
// data. The clinical tabs stand for everyone and say why they are closed; the other two only for
// who reads them. The alert chips stand over every tab.
import { Button, EmptyState, Tab, TabList, TabPanel, Tabs } from '@shifa/ui';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { AppointmentsCard } from '../../appointments/chart-card/appointments-card.tsx';
import { accountAccess, BalanceReadError, usePatientBalance } from '../../billing/account-data.ts';
import { MovementsCard, OpenInvoicesCard } from '../../billing/balance/account-lists.tsx';
import { BalanceCard } from '../../billing/balance/balance-card.tsx';
import { useCapabilities } from '../../capabilities.ts';
import type { Alert } from '../../clinical/alerts.tsx';
import { ChartAlerts } from '../../clinical/chart/chart-alerts.tsx';
import { ClinicalTab } from '../../clinical/chart/clinical-tab.tsx';
import { readsRecord } from '../../clinical/chart/data.ts';
import { RecordClosed } from '../../clinical/chart/denied.tsx';
import { useCanAttach, useFilesChanged } from '../../clinical/chart/files-slots.tsx';
import { useChartRecord } from '../../clinical/chart/use-chart-record.ts';
import { FilesPanel } from '../../clinical/files/files-panel.tsx';
import { PatientTeeth, teethAtAge } from '../../clinical/files/patient-teeth.ts';
import { HistoryTab, type HistoryTarget } from '../../clinical/history/history-tab.tsx';
import { Panel } from '../../clinical/panel.tsx';
import { ChartPlans, seesOffers } from '../../clinical/plans/chart-plans.tsx';
import { ADULT } from '../../clinical/plans/plans-tab.tsx';
import { usePlansText } from '../../clinical/plans/words.ts';
import { ChartTeeth } from '../../clinical/teeth/chart-teeth.tsx';
import { useClinicalText } from '../../clinical/text.ts';
import type { SessionView } from '../../session.ts';
import { holds, type PatientChart } from '../data.ts';
import { ageOf } from '../format.ts';

const TABS = [
  'data',
  'clinical',
  'teeth',
  'plans',
  'history',
  'files',
  'appointments',
  'billing',
] as const;
type ChartTab = (typeof TABS)[number];

const TAB_WORD = {
  data: 'chartTabData',
  clinical: 'chartTabClinical',
  teeth: 'chartTabTeeth',
  history: 'chartTabHistory',
  files: 'attachFiles',
  appointments: 'chartTabAppointments',
  billing: 'chartTabBilling',
} as const;

const CLINICIANS: ReadonlySet<string> = new Set(['doctor', 'assistant']);

function useTab(session: SessionView | undefined, hasTeeth: boolean) {
  const search: Record<string, unknown> = useSearch({ strict: false });
  const navigate = useNavigate();
  const shown = TABS.filter(
    (tab) =>
      ((tab !== 'teeth' && tab !== 'plans') || hasTeeth || search['tab'] === tab) &&
      (tab !== 'appointments' || holds(session, 'appointments.view')) &&
      (tab !== 'billing' || accountAccess(session).view),
  );
  const clinician =
    readsRecord(session) && session?.roles.some((r) => CLINICIANS.has(r.role)) === true;
  const tab: ChartTab = shown.find((t) => t === search['tab']) ?? (clinician ? 'clinical' : 'data');
  /** The plan the address opens on, until another tab is chosen. */
  const planId = typeof search['plan'] === 'string' ? search['plan'] : null;
  const go = (next: string) => {
    void navigate({ to: '.', search: { tab: next }, replace: true });
  };
  return { tab, planId, shown, go };
}

const yearsOf = (birthDate: string) => {
  const { value, unit } = ageOf(birthDate);
  return unit === 'years' ? value : Math.floor(value / 12);
};

/** On a phone the tabs scroll sideways: the open one is brought into view. */
function useTabInView(index: number) {
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const open = place.current?.querySelectorAll('[role="tab"]').item(index);
    const list = open?.closest('[role="tablist"]');
    if (!open || !list) return;
    const [seen, room] = [open.getBoundingClientRect(), list.getBoundingClientRect()];
    if (seen.left < room.left) list.scrollLeft += seen.left - room.left;
    else if (seen.right > room.right) list.scrollLeft += seen.right - room.right;
  }, [index]);
  return place;
}

/** A merged chart holds no record of its own: it went to the kept one. */
function MergedRecord({
  title,
  into,
  onOpen,
}: {
  title: string;
  into: NonNullable<PatientChart['mergedInto']>;
  onOpen: () => void;
}) {
  const text = useClinicalText();
  const number = String(into.fileNumber);
  return (
    <Panel title={title} titleHidden data-testid="record-merged">
      <EmptyState
        icon="copy"
        title={text('chartMovedTitle', { number })}
        description={text('chartMovedText')}
        actions={
          <Button variant="primary" onClick={onOpen}>
            {text('chartMovedOpen', { number })}
          </Button>
        }
      />
    </Panel>
  );
}

/** «الفواتير»; a doctor reads the account of their own patients only (404 otherwise, A-06). */
function BillingTab({ tenantId, patientId }: { tenantId: string; patientId: string }) {
  const text = useClinicalText();
  const { error } = usePatientBalance(tenantId, patientId, true);
  if (error instanceof BalanceReadError && error.status === 404)
    return (
      <Panel title={text('chartTabBilling')} titleHidden>
        <EmptyState
          icon="eye-slash"
          title={text('chartBillingClosedTitle')}
          description={text('chartBillingClosedText')}
        />
      </Panel>
    );
  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
      {/* On a phone what is owed comes before the lists. */}
      <div className="min-w-0 lg:order-last">
        <BalanceCard tenantId={tenantId} patientId={patientId} />
      </div>
      <div className="flex min-w-0 flex-col gap-5 lg:col-span-2">
        <OpenInvoicesCard tenantId={tenantId} patientId={patientId} />
        <MovementsCard tenantId={tenantId} patientId={patientId} />
      </div>
    </div>
  );
}

export function ChartTabs({
  session,
  chart,
  data,
}: {
  session: SessionView | undefined;
  chart: PatientChart;
  /** «البيانات». */
  data: ReactNode;
}) {
  const text = useClinicalText();
  const plansText = usePlansText();
  const titleOf = (name: ChartTab) =>
    name === 'plans' ? plansText('tabPlans') : text(TAB_WORD[name]);
  const navigate = useNavigate();
  const tenantId = session?.tenantId ?? '';
  const patientId = chart.id;
  const may = readsRecord(session);
  // Told by the clinic's features; after they lapsed, by the record itself, once it was read.
  const { data: features } = useCapabilities(tenantId);
  const pack = features ? features.entitlements['pack.dental'] === true : undefined;
  const [recorded, setRecorded] = useState(false);
  const { tab, planId, shown, go } = useTab(session, pack === true || recorded);
  const [opened, setOpened] = useState(false);
  if (tab === 'teeth' && !opened) setOpened(true);
  const [seesPlans, setSeesPlans] = useState(false);
  if (tab === 'plans' && !seesPlans) setSeesPlans(true);
  const tabs = useTabInView(shown.indexOf(tab));
  const [target, setTarget] = useState<HistoryTarget | null>(null);
  const into = chart.mergedInto;
  const record = useChartRecord({ tenantId, patientId, reads: may && into === null, tab });
  if ((record.summary.data?.teeth ?? null) !== null && !recorded) setRecorded(true);
  const closed = !may || record.denied !== undefined;
  const owner = session?.roles.some((r) => r.role === 'owner') === true;
  const why = record.denied?.why ?? (owner ? 'ownerOff' : 'role');
  const atDesk = closed && seesOffers(session, why);

  const attaches = useCanAttach();
  const filesChanged = useFilesChanged(tenantId, patientId, tab === 'clinical');
  const [filesTurn, setFilesTurn] = useState(0);

  const toHistory = (next: HistoryTarget) => {
    setTarget(next);
    go('history');
  };
  const onAlert = (alert: Alert) => {
    // «لا حساسية معروفة» is no item of the lists: its card says it.
    const itemId = alert.kind === 'no_known_allergy' ? null : alert.historyItemId;
    toHistory(itemId === null ? { card: 'allergy' } : { itemId });
  };
  /** A clinical tab, or why there is none. */
  const clinical = (
    name: 'clinical' | 'teeth' | 'plans' | 'history' | 'files',
    body: ReactNode,
  ) => {
    const title = titleOf(name);
    const isOpen =
      !closed || (name === 'files' && attaches && why === 'role') || (name === 'plans' && atDesk);
    if (!isOpen)
      return (
        <RecordClosed title={title} why={why} patientId={patientId} name={chart.displayName} />
      );
    if (into !== null)
      return (
        <MergedRecord
          title={title}
          into={into}
          onOpen={() => {
            void navigate({
              to: '/patients/$id',
              params: { id: into.id },
              search: { tab: name },
            });
          }}
        />
      );
    return body;
  };

  return (
    <>
      {may && into === null && <ChartAlerts read={record.alerts} onSelect={onAlert} />}
      <Tabs
        value={tab}
        onValueChange={(next) => {
          setTarget(null);
          go(next);
        }}
      >
        <div ref={tabs}>
          <TabList aria-label={text('chartTabs')}>
            {shown.map((t) => (
              // Narrower than usual, so a tablet shows all of them.
              <Tab key={t} value={t} className="px-3">
                {titleOf(t)}
              </Tab>
            ))}
          </TabList>
        </div>
        <TabPanel value="data">
          <div className="flex flex-col gap-5">{data}</div>
        </TabPanel>
        <TabPanel value="clinical">
          {clinical(
            'clinical',
            <ClinicalTab
              tenantId={tenantId}
              patientId={patientId}
              name={chart.displayName}
              fileNumber={chart.fileNumber}
              record={record}
              onHistory={() => {
                toHistory({ card: 'medication' });
              }}
            />,
          )}
        </TabPanel>
        {/* Stays once it was opened: each reading of the mouth is audited. */}
        {opened && shown.includes('teeth') && (
          <div role="tabpanel" aria-label={text('chartTabTeeth')} hidden={tab !== 'teeth'}>
            {clinical(
              'teeth',
              <ChartTeeth
                tenantId={tenantId}
                patientId={patientId}
                name={chart.displayName}
                sex={chart.sex}
                active={tab === 'teeth'}
                isOff={pack === false}
                filesTurn={filesTurn}
              />,
            )}
          </div>
        )}
        {seesPlans && shown.includes('plans') && (
          <div role="tabpanel" aria-label={titleOf('plans')} hidden={tab !== 'plans'}>
            {clinical(
              'plans',
              <ChartPlans
                atDesk={atDesk}
                tenantId={tenantId}
                patient={chart}
                planId={planId}
                isMinor={yearsOf(chart.birthDate) < ADULT}
                isOff={pack === false}
                active={tab === 'plans'}
              />,
            )}
          </div>
        )}
        <TabPanel value="history">
          {clinical(
            'history',
            <HistoryTab
              tenantId={tenantId}
              patientId={patientId}
              sex={chart.sex}
              record={record}
              target={target}
            />,
          )}
        </TabPanel>
        <TabPanel value="files">
          {clinical(
            'files',
            <PatientTeeth value={pack === true ? teethAtAge(yearsOf(chart.birthDate)) : null}>
              <FilesPanel
                patientId={patientId}
                name={chart.displayName}
                onChanged={() => {
                  filesChanged();
                  setFilesTurn((n) => n + 1);
                }}
              />
            </PatientTeeth>,
          )}
        </TabPanel>
        {shown.includes('appointments') && (
          <TabPanel value="appointments">
            <AppointmentsCard
              patient={{
                id: patientId,
                displayName: chart.displayName,
                fileNumber: chart.fileNumber,
              }}
            />
          </TabPanel>
        )}
        {shown.includes('billing') && (
          <TabPanel value="billing">
            <BillingTab tenantId={tenantId} patientId={patientId} />
          </TabPanel>
        )}
      </Tabs>
    </>
  );
}
