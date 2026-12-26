// «أوراق اليوم» at `/papers` (slice A-08-08; drawing `A08Today`, approved 2026-12-23; spec A-08 criteria
// 26, 27, 43, 55, 56; OD-261): the papers issued today in the active branch, for who holds
// `clinical.documents.print`. It prints them, says which to take back from a patient, and prints
// «ورقة وصفة فارغة». Never the content of a paper, and nothing for a support session.
import { Button, Callout, EmptyState, Input, Select } from '@shifa/ui';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { AppFrame } from '../../account/app-frame.tsx';
import { useActiveClinic, useSignedIn } from '../../account/data.ts';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { useBookingDoctors } from '../../appointments/data.ts';
import { wallClock } from '../../appointments/time.ts';
import { isSupport } from '../../guard.ts';
import { holds } from '../../patients/data.ts';
import { RealtimeProvider, useShellRealtimeToken } from '../../realtime/index.ts';
import { NOUN, numberWords, useDocumentText } from '../documents/text.ts';
import { Panel } from '../panel.tsx';
import { Chips } from '../printing/branding-sections.tsx';
import { PageDenied, PageFailed, PageLoading } from '../printing/page-parts.tsx';
import { usePrintingText } from '../printing/text.ts';
import { BlankSheetDialog } from './blank-sheet-dialog.tsx';
import { PapersDenied, useBlankSheetsAhead, usePapersSignal, useTodaysPapers } from './data.ts';
import { PapersList } from './papers-list.tsx';
import {
  type Shown,
  type TodayDocument,
  type TodayDocuments,
  timeOrDate,
  toTakeBack,
  viewOf,
} from './papers-model.ts';
import { type PapersPrint, usePapersPrint } from './use-papers-print.ts';

const ALL = 'all';
const QUERY_MAX = 100;

function Heard({ tenantId, branchId }: { tenantId: string; branchId: string }) {
  usePapersSignal(tenantId, branchId);
  return null;
}

/** The papers that came after the page was first read. */
function useFresh(items: readonly TodayDocument[] | undefined): ReadonlySet<string> {
  const known = useRef<Set<string> | null>(null);
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    if (items === undefined) return;
    const ids = items.map((i) => i.id);
    if (known.current === null) {
      known.current = new Set(ids);
      return;
    }
    const held = known.current;
    const came = ids.filter((id) => !held.has(id));
    if (came.length === 0) return;
    for (const id of came) held.add(id);
    setFresh((before) => new Set([...before, ...came]));
  }, [items]);
  return fresh;
}

function TakeBack({ papers, zone }: { papers: readonly TodayDocument[]; zone: string }) {
  const text = usePrintingText();
  const words = useDocumentText();
  const [first] = papers;
  if (first === undefined) return null;
  if (papers.length > 1)
    return (
      <Callout tone="danger" title={text('takeBackMany', { count: papers.length })}>
        {text('takeBackManyText')}
      </Callout>
    );
  return (
    <Callout
      tone="danger"
      title={text('takeBackTitle', {
        paper: `${words(NOUN[first.kind])} ${numberWords(first.number)}`,
        name: first.patient.displayName,
      })}
    >
      {text('takeBackText', {
        time: first.cancelledAt === null ? '' : timeOrDate(first.cancelledAt, zone),
        doctor: first.doctorName,
      })}
    </Callout>
  );
}

function PapersCard({
  read,
  printing,
  online,
  doctorId,
  onDoctor,
}: {
  read: TodayDocuments;
  printing: PapersPrint;
  online: boolean;
  doctorId: string | null;
  onDoctor: (id: string | null) => void;
}) {
  const text = usePrintingText();
  const [query, setQuery] = useState('');
  const [state, setState] = useState<Shown>(ALL);
  const fresh = useFresh(read.items);
  const { groups, counts } = viewOf(read.items, { query, state, sent: printing.sent });
  const nothing = read.items.length === 0 && doctorId === null;
  return (
    <Panel title={text('papersTitle')} titleHidden>
      <div className="flex flex-wrap gap-3">
        <Input
          className="min-w-0 flex-1 basis-(--shifa-width-60)"
          label={text('papersSearch')}
          type="search"
          autoComplete="off"
          maxLength={QUERY_MAX}
          value={query}
          onValueChange={setQuery}
        />
        <Select
          label={text('papersDoctor')}
          items={[
            { value: ALL, label: text('papersAllDoctors') },
            ...read.doctors.map((d) => ({ value: d.memberId, label: d.name })),
          ]}
          value={doctorId ?? ALL}
          // Another doctor's papers are read; offline there is only what is here.
          disabled={!online}
          onValueChange={(value) => {
            onDoctor(value === ALL ? null : value);
          }}
        />
      </div>
      <Chips
        label={text('papersStates')}
        value={state}
        items={[
          { value: 'all', label: text('papersAll', { count: counts.all }) },
          { value: 'waiting', label: text('papersWaiting', { count: counts.waiting }) },
          { value: 'printed', label: text('papersPrinted', { count: counts.printed }) },
          { value: 'cancelled', label: text('papersCancelled', { count: counts.cancelled }) },
        ]}
        onPick={(value) => {
          setState(value as Shown);
        }}
      />
      {groups.length === 0 ? (
        <EmptyState
          icon="printer"
          headingLevel={2}
          title={text(nothing ? 'papersNone' : 'papersNoMatch')}
          description={text(nothing ? 'papersNoneText' : 'papersNoMatchText')}
        />
      ) : (
        <PapersList
          groups={groups}
          zone={read.timeZone}
          printing={printing}
          fresh={fresh}
          locked={!online}
        />
      )}
    </Panel>
  );
}

function Papers({
  tenantId,
  branchId,
  online,
}: {
  tenantId: string;
  branchId: string;
  online: boolean;
}) {
  const text = usePrintingText();
  const words = useDocumentText();
  const [doctorId, setDoctorId] = useState<string | null>(null);
  const today = useTodaysPapers(tenantId, branchId, doctorId, true);
  const printing = usePapersPrint(tenantId, branchId);
  // While another doctor's papers are read, the last list stays.
  const last = useRef<TodayDocuments | undefined>(undefined);
  if (today.data) last.current = today.data;
  const read = today.data ?? last.current;
  // Back on the line: what came meanwhile.
  const away = useRef(false);
  const { refetch } = today;
  useEffect(() => {
    if (!online) away.current = true;
    else if (away.current) {
      away.current = false;
      void refetch();
    }
  }, [online, refetch]);

  // The names already here go too.
  if (today.error instanceof PapersDenied)
    return <PageDenied title={text('papersDeniedTitle')} text={text('papersDeniedText')} />;
  if (read === undefined) {
    if (!online)
      return (
        <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
          {text('papersOfflineEmpty')}
        </Callout>
      );
    return today.isError ? (
      <PageFailed title={text('papersFailedTitle')} retry={() => void today.refetch()} />
    ) : (
      <PageLoading />
    );
  }
  const { items, timeZone } = read;
  const time = wallClock(today.dataUpdatedAt || Date.now(), timeZone);
  const waiting = items.some((i) => i.cancelledAt === null && !i.printed);
  const done =
    doctorId === null &&
    items.some((i) => i.cancelledAt === null) &&
    !waiting &&
    printing.problem === null &&
    Object.keys(printing.sent).length === 0;
  return (
    <>
      {!online ? (
        <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
          {text('papersOfflineText', { time })}
        </Callout>
      ) : (
        today.isError && (
          <Callout
            tone="warning"
            title={text('papersLateTitle')}
            action={
              <Button size="sm" variant="secondary" onClick={() => void today.refetch()}>
                {text('retry')}
              </Button>
            }
          >
            {text('papersLateText', { time })}
          </Callout>
        )
      )}
      <TakeBack papers={items.filter(toTakeBack)} zone={timeZone} />
      {printing.problem !== null && (
        <Callout tone="danger" title={words('printFailedTitle')}>
          {words(printing.problem)}
        </Callout>
      )}
      {printing.backFailed && (
        <Callout tone="danger" title={text('takeBackFailedTitle')}>
          {words('printFailedText')}
        </Callout>
      )}
      {done && (
        <Callout tone="success" title={text('papersDoneTitle')}>
          {text('papersDoneText')}
        </Callout>
      )}
      <PapersCard
        read={read}
        printing={printing}
        online={online}
        doctorId={doctorId}
        onDoctor={setDoctorId}
      />
    </>
  );
}

export function PapersPage() {
  const text = usePrintingText();
  const fetchToken = useShellRealtimeToken();
  const session = useSignedIn();
  const online = useOnline();
  const clinic = useActiveClinic(session);
  const tenantId = session?.tenantId ?? '';
  const branchId = session?.branchId ?? null;
  const support = isSupport(session);
  const allowed = holds(session, 'clinical.documents.print') && !support;
  const ready = allowed && branchId !== null;
  const doctors = useBookingDoctors(tenantId, branchId ?? '', ready);
  useBlankSheetsAhead(tenantId, branchId, ready ? (doctors.data ?? []).map((d) => d.memberId) : []);
  const [blank, setBlank] = useState(false);
  const [blankSent, setBlankSent] = useState<number | null>(null);
  if (!session) return null;
  const branch = clinic?.branches.find((b) => b.id === branchId)?.name ?? clinic?.name ?? '';
  let body: ReactNode;
  if (support)
    // The list is refused to a support session (the screen contract).
    body = <PageDenied title={text('papersSupportTitle')} text={text('papersSupportText')} />;
  else if (!allowed)
    body = <PageDenied title={text('papersDeniedTitle')} text={text('papersDeniedText')} />;
  else if (branchId === null)
    body = <PageDenied title={text('papersBranchTitle')} text={text('papersBranchText')} />;
  else
    body = (
      <>
        {blankSent !== null && (
          <Callout tone="success" title={text('blankSentTitle', { count: blankSent })}>
            {text('blankSentText')}
          </Callout>
        )}
        <Papers key={branchId} tenantId={tenantId} branchId={branchId} online={online} />
        <RealtimeProvider key={`live:${branchId}`} fetchToken={fetchToken}>
          <Heard tenantId={tenantId} branchId={branchId} />
        </RealtimeProvider>
        {blank && (
          <BlankSheetDialog
            tenantId={tenantId}
            branchId={branchId}
            doctors={doctors.data ?? []}
            retryDoctors={
              doctors.isError && doctors.data === undefined ? () => void doctors.refetch() : null
            }
            onClose={() => {
              setBlank(false);
            }}
            onSent={(copies) => {
              setBlank(false);
              setBlankSent(copies);
            }}
          />
        )}
      </>
    );
  return (
    <AppFrame
      current="papers"
      title={text('papersTitle')}
      description={
        !ready ? '' : branch === '' ? text('papersTextNoName') : text('papersText', { branch })
      }
      actions={
        ready && (
          <Button
            variant="secondary"
            startIcon="printer"
            // Without a doctor's name there is no sheet: the dialog says why.
            disabled={doctors.isPending}
            onClick={() => {
              setBlankSent(null);
              setBlank(true);
            }}
          >
            {text('blankTitle')}
          </Button>
        )
      }
    >
      {body}
    </AppFrame>
  );
}
