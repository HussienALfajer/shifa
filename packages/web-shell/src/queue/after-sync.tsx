// «بعد المزامنة» on «العمل دون اتصال» (slice A-05-16; drawing `A05Sync` `results` and `clean`;
// spec A-05 criteria 24, 25, 42; I14, I16; contract row "After sync"): the server's results kept
// on the device, grouped as drawn (numbers changed, conflicts, refused, probable duplicates,
// notices), each row with the device's time and the time the answer came, and «تمّت المراجعة»;
// «تمّت مراجعة الكل» above. A changed ticket reprints by the server (`copy: true`, its own number
// and token), one by one or every one in one print job; 409 `not_waiting` marks its row and the
// others still print. «فتح الملف» opens A-03's chart (its audited read); a conflict on an arrival
// cancelled online offers «مراجع بدون موعد» for the chart and doctor.
import { Button, EmptyState, RecordList, type RecordListItem } from '@shifa/ui';
import { useNavigate } from '@tanstack/react-router';
import { type ReactNode, useEffect, useState } from 'react';
import { dayClock, todayIn, wallClock } from '../appointments/time.ts';
import { BillingAfterSync } from '../billing/offline/after-sync.tsx';
import { MoneyAsk } from '../billing/offline/money-ask.tsx';
import { refusedBilling, shownPatient, unrecordedCash } from '../billing/offline/pending.tsx';
import { useBillingText } from '../billing/text.ts';
import {
  changedTickets,
  fileRemapText,
  groupsOf,
  REVIEWED,
  type ReviewRow,
  reviewRows,
} from '../offline/after-sync.ts';
import { BILLING_COMMANDS, type BillingRow, billingRows } from '../offline/after-sync-billing.ts';
import type { LocalDay } from '../offline/local-day.ts';
import { markReviewed, resultsOf, type StoredResult } from '../offline/store.ts';
import { useOffline } from '../offline/use-offline.tsx';
import { useShell } from '../providers.tsx';
import { type QueueTicket, queueWrites } from './data.ts';
import { type Printing, PrintSheet } from './print-sheet.tsx';
import { COMMAND_WORD, CONFLICT_WORD, REJECTED_WORD } from './sync-words.ts';
import { type QueueText, useQueueText } from './text.ts';

/** The results kept on this device, read again when results land or are marked. */
function useResults(): StoredResult[] | null {
  const offline = useOffline();
  const [results, setResults] = useState<StoredResult[] | null>(null);
  const [mark, setMark] = useState(0);
  const { db, resultsVersion } = offline;
  useEffect(() => {
    if (!db) return;
    let live = true;
    void resultsOf(db)
      .then((all) => {
        if (live) setResults(all);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [db, resultsVersion, mark]);
  useEffect(() => {
    const again = () => {
      setMark((m) => m + 1);
    };
    window.addEventListener(REVIEWED, again);
    return () => {
      window.removeEventListener(REVIEWED, again);
    };
  }, []);
  return results;
}

/** The rows of «بعد المزامنة» on this device: A-05's and the billing's (A-06-13). */
export function useReviewRows(): { rows: ReviewRow[]; billing: BillingRow[] } | null {
  const results = useResults();
  const held = useOffline().billing?.rates.rates;
  const current = held ? new Set(held.flatMap((t) => (t.current ? [t.current.id] : []))) : null;
  return results === null
    ? null
    : { rows: reviewRows(results), billing: billingRows(results, current) };
}

function nameOf(row: ReviewRow, local: LocalDay | null, text: QueueText): string {
  const fromDay =
    (row.appointmentId ? local?.entries.get(row.appointmentId)?.entry.patient.displayName : null) ??
    (row.patientId ? local?.patients.get(row.patientId)?.displayName : null);
  if (fromDay) return fromDay;
  const p = row.stored.command.payload.patient;
  const names = p ? [p.givenName, p.fatherName, p.familyName].filter((n) => n) : [];
  return names.length > 0 ? names.join(' ') : text('afterPatientUnknown');
}

/** The appointment's doctor: a cancelled one has left the cards, so by its row of the day. */
function doctorOf(row: ReviewRow, local: LocalDay | null) {
  if (!local) return null;
  const memberId =
    (row.appointmentId ? local.doctorOfAppointment.get(row.appointmentId) : undefined) ??
    row.stored.command.payload.doctorMemberId;
  return (
    local.day.cards.find((c) => c.doctor.memberId === memberId)?.doctor ??
    local.doctors.find((d) => d.memberId === memberId) ??
    null
  );
}

export function AfterSync({ rows, billing }: { rows: ReviewRow[]; billing: BillingRow[] }) {
  const text = useQueueText();
  const navigate = useNavigate();
  const { shell } = useShell();
  const offline = useOffline();
  const local = offline.local;
  const zone = local?.day.timeZone ?? 'UTC';
  const today = local?.day.date ?? todayIn(zone);
  const billingText = useBillingText();
  const [printing, setPrinting] = useState<Printing | null>(null);
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const [failed, setFailed] = useState(false);
  const [ask, setAsk] = useState<{
    row: ReviewRow | BillingRow;
    moved: string;
    name: string;
  } | null>(null);
  const groups = groupsOf(rows);
  const changed = changedTickets(rows).filter((r) => !gone.has(r.key));

  const isMoney = (row: ReviewRow | BillingRow) => unrecordedCash(billingText, row) !== null;
  const plain = [...rows, ...billing].filter((row) => !isMoney(row));

  const mark = async (list: readonly (ReviewRow | BillingRow)[]) => {
    if (!offline.db) return;
    await markReviewed(
      offline.db,
      list.flatMap((r) => [
        { commandId: r.stored.commandId, kind: r.kind },
        // One billing row can stand for several results (A-06-13).
        ...('others' in r ? r.others.map((commandId) => ({ commandId, kind: r.kind })) : []),
      ]),
    );
    window.dispatchEvent(new Event(REVIEWED));
  };
  /** Cash the server did not record is asked about first: nothing else here says it was taken. */
  const review = async (row: ReviewRow | BillingRow) => {
    const moved = unrecordedCash(billingText, row);
    if (moved === null) return mark([row]);
    setAsk({ row, moved, name: shownPatient(billingText, row.stored) });
  };

  /** The server's copies of the rows' tickets; a row no longer waiting is marked. */
  const reprint = async (list: readonly ReviewRow[]) => {
    const writes = queueWrites(shell.api);
    const tickets: QueueTicket[] = [];
    const left = new Set(gone);
    let error = false;
    for (const row of list) {
      if (!row.appointmentId) continue;
      const answer = await writes.ticket(row.appointmentId);
      if (answer.kind === 'ok') tickets.push(answer.value);
      else if (answer.kind === 'refused' && answer.code === 'not_waiting') left.add(row.key);
      else error = true;
    }
    setGone(left);
    setFailed(error);
    if (tickets.length > 0) setPrinting({ kind: 'tickets', tickets, timeZone: zone });
  };

  const times = (row: ReviewRow) => ({
    text: text('afterTimes', {
      device: dayClock(row.stored.command.deviceTime, zone, today),
      server: dayClock(row.stored.at, zone, today),
    }),
    kind: 'muted' as const,
  });
  const reviewed = (row: ReviewRow) => [
    {
      icon: 'check' as const,
      label: text('afterReviewed'),
      onClick: () => void review(row),
    },
  ];
  const openChart = (id: string) => {
    void navigate({ to: '/patients/$id', params: { id } });
  };

  const remapItem = (row: Extract<ReviewRow, { kind: 'remap' }>): RecordListItem => {
    const doctor = doctorOf(row, local);
    const details = [
      ...(doctor
        ? [{ text: `${doctor.name} · ${text(COMMAND_WORD[row.stored.command.type])}` }]
        : []),
      ...(row.file ? [{ text: text('remapFile', { file: fileRemapText(row.file) }) }] : []),
      ...(gone.has(row.key) ? [{ badge: text('afterNotWaiting'), tone: 'warning' as const }] : []),
    ];
    const patientId = row.patientId;
    return {
      id: row.key,
      title: nameOf(row, local, text),
      details,
      cells: [
        {
          text: row.ticket
            ? text('remapTicket', { from: row.ticket.from, to: row.ticket.to })
            : '—',
          kind: 'number',
        },
        times(row),
      ],
      ...(row.ticket && row.appointmentId && !gone.has(row.key)
        ? {
            action: {
              label: text('afterReprint'),
              variant: 'secondary' as const,
              onClick: () => void reprint([row]),
            },
          }
        : row.file && patientId
          ? {
              action: {
                label: text('afterOpenChart'),
                variant: 'secondary' as const,
                onClick: () => {
                  openChart(patientId);
                },
              },
            }
          : {}),
      tools: reviewed(row),
    };
  };

  const conflictItem = (row: Extract<ReviewRow, { kind: 'conflict' }>): RecordListItem => {
    const d = row.detail;
    const when = d.at ? wallClock(d.at, zone) : '';
    const who = d.byName
      ? d.deviceLabel
        ? text('conflictWho', { name: d.byName, device: d.deviceLabel, time: when })
        : text('conflictWhoNoDevice', { name: d.byName, time: when })
      : when
        ? text('conflictWhen', { time: when })
        : null;
    const doctor = doctorOf(row, local);
    const patientId =
      row.patientId ?? local?.entries.get(row.appointmentId ?? '')?.entry.patient.id;
    return {
      id: row.key,
      title: `${text(COMMAND_WORD[row.stored.command.type])}: ${nameOf(row, local, text)}`,
      icon: 'warning',
      details: [
        { badge: text(CONFLICT_WORD[row.code]), tone: 'warning' },
        ...(who ? [{ text: who }] : []),
      ],
      cells: [times(row)],
      ...(row.walkIn && doctor
        ? {
            action: {
              label: text('afterWalkIn'),
              variant: 'secondary' as const,
              onClick: () => {
                void navigate({
                  to: '/queue',
                  search: { walkIn: doctor.memberId, ...(patientId ? { patient: patientId } : {}) },
                });
              },
            },
          }
        : {}),
      tools: reviewed(row),
    };
  };

  const rejectedItem = (row: Extract<ReviewRow, { kind: 'rejected' }>): RecordListItem => {
    const money = BILLING_COMMANDS.has(row.stored.command.type)
      ? refusedBilling(billingText, row.stored, row.code !== 'command_id_taken')
      : null;
    const name = money?.name ?? nameOf(row, local, text);
    const patientId = money?.patientId ?? null;
    // What to do comes first, why it was refused last; of money maybe saved the words say both.
    const why = money && row.code === 'command_id_taken' ? [] : [reasonOf(row, rows, text)];
    return {
      id: row.key,
      title: `${text(COMMAND_WORD[row.stored.command.type])}: ${name}`,
      icon: 'warning',
      details: [
        ...(money?.badge ? [{ badge: money.badge, tone: 'warning' as const }] : []),
        ...[...(money?.lines ?? []), ...why].map((t) => ({ text: t })),
      ],
      cells: [times(row)],
      ...(money
        ? {
            action: {
              label: patientId === null ? billingText('syncOpenBilling') : text('afterOpenChart'),
              variant: 'secondary' as const,
              onClick: () => {
                if (patientId === null) void navigate({ to: '/billing' });
                else openChart(patientId);
              },
            },
          }
        : {}),
      tools: reviewed(row),
    };
  };

  const duplicateItem = (row: Extract<ReviewRow, { kind: 'duplicate' }>): RecordListItem => {
    const file = row.stored.result.remaps.fileNumber?.to;
    const patientId = row.patientId;
    return {
      id: row.key,
      title: nameOf(row, local, text),
      details: [{ text: text('duplicateLine', { file: file ?? '—' }) }],
      cells: [times(row)],
      ...(patientId
        ? {
            action: {
              label: text('afterOpenChart'),
              variant: 'secondary' as const,
              onClick: () => {
                openChart(patientId);
              },
            },
          }
        : {}),
      tools: [
        ...row.duplicateOf.map((id, i) => ({
          icon: 'file-text' as const,
          label: text('afterOpenOther', { n: i + 1 }),
          onClick: () => {
            openChart(id);
          },
        })),
        ...reviewed(row),
      ],
    };
  };

  const noticeItem = (row: Extract<ReviewRow, { kind: 'notice' }>): RecordListItem => ({
    id: row.key,
    title: nameOf(row, local, text),
    icon: 'info',
    details: [{ text: text('noticeAutoNoShowUndone') }],
    cells: [times(row)],
    tools: reviewed(row),
  });

  const section = (id: string, title: string, items: RecordListItem[], foot?: ReactNode) =>
    items.length === 0 ? null : (
      <section aria-labelledby={id} className="flex flex-col gap-2">
        <h3 id={id} className="m-0 text-heading-sm">
          {title}
        </h3>
        <RecordList aria-label={title} layout="stack" size="sm" items={items} footer={foot} />
      </section>
    );

  return (
    <section aria-labelledby="after-sync" data-testid="after-sync" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="after-sync" className="m-0 me-auto text-heading-sm">
          {text('afterTitle')}
        </h2>
        {changed.length > 0 && (
          <Button variant="primary" startIcon="printer" onClick={() => void reprint(changed)}>
            {text('afterReprintAll', { count: changed.length })}
          </Button>
        )}
        {plain.length > 0 && (
          <Button variant="secondary" startIcon="check" onClick={() => void mark(plain)}>
            {text('afterReviewedAll')}
          </Button>
        )}
      </div>
      {failed && <p className="m-0 text-data text-text-danger">{text('afterReprintFailed')}</p>}
      {rows.length === 0 && billing.length === 0 ? (
        <EmptyState
          art="jasmine"
          title={text('afterCleanTitle')}
          description={text('afterCleanBody')}
          headingLevel={3}
        />
      ) : (
        <>
          {section(
            'after-remaps',
            text('groupRemaps', { count: groups.remaps.length }),
            groups.remaps.map(remapItem),
          )}
          {section(
            'after-conflicts',
            text('groupConflicts', { count: groups.conflicts.length }),
            groups.conflicts.map(conflictItem),
          )}
          {section(
            'after-rejected',
            text('groupRejected', { count: groups.rejected.length }),
            groups.rejected.map(rejectedItem),
            groups.rejected.some(isMoney) ? billingText('syncMoneyFoot') : undefined,
          )}
          {section(
            'after-duplicates',
            text('groupDuplicates', { count: groups.duplicates.length }),
            groups.duplicates.map(duplicateItem),
            text('duplicatesFoot'),
          )}
          {section(
            'after-notices',
            text('groupNotices', { count: groups.notices.length }),
            groups.notices.map(noticeItem),
          )}
        </>
      )}
      {/* Outside the list: its saved refund stays open after the last row is reviewed. */}
      <BillingAfterSync rows={billing} onReview={review} onRefunded={(row) => mark([row])} />
      {rows.length > 0 && <p className="m-0 text-caption text-text-muted">{text('afterLine')}</p>}
      <MoneyAsk
        ask={ask}
        onMark={() => mark(ask === null ? [] : [ask.row])}
        onClose={() => {
          setAsk(null);
        }}
      />
      {printing && <PrintSheet printing={printing} />}
    </section>
  );
}

/** `depends_on_failed` names the change it followed (the walk-in's registration). */
function reasonOf(
  row: Extract<ReviewRow, { kind: 'rejected' }>,
  rows: readonly ReviewRow[],
  text: QueueText,
): string {
  if (row.code !== 'depends_on_failed') return text(REJECTED_WORD[row.code]);
  const ref = row.stored.command.payload.patientRef;
  const before = rows.find((r) => r.stored.commandId === ref);
  const change = before
    ? text(COMMAND_WORD[before.stored.command.type])
    : text(COMMAND_WORD.register_patient);
  return text('rejectedDependsOnFailed', { change });
}
