// The body of «الإعدادات السريرية» (slice A-07-15; `A07ClinicalSettings`; spec A-07 criteria 9, 21,
// 56): the ranges with a sample tile, the hours of «بانتظار التوقيع», and one save bar over what
// changed, sent with the version it was read at. Keyed by that version, so a save or a fresh read
// starts from what the server answered.
import type { VitalBand } from '@shifa/clinical-templates/vitals';
import { CLINICAL_SETTING_RULES, DEFAULT_TIME_ZONE } from '@shifa/contracts';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Button,
  Callout,
  DecimalField,
  useToast,
  VitalTile,
} from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useBlocker } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { buttonLinkClass } from '../../admin/button-link.tsx';
import { wallClock } from '../../appointments/time.ts';
import { useShell } from '../../providers.tsx';
import { clinicalResult, type ErrorBody } from '../data.ts';
import { Panel } from '../panel.tsx';
import { dateOn } from '../text.ts';
import { plain } from '../vitals/model.ts';
import { type ClinicalSettings, isClinicOf, type RangedVital, setupKey } from './data.ts';
import {
  type CellDraft,
  cellKey,
  cellOf,
  changesOf,
  EMPTY_DRAFT,
  HOURS_KEY,
  HOURS_RULES,
  restoredRange,
  type SetupDraft,
  sampleOf,
} from './draft.ts';
import { LogDrawer } from './log-drawer.tsx';
import { NewVersion } from './new-version.tsx';
import { cellId, RangesTable } from './ranges-table.tsx';
import { RANGED_WORD, unitOf, useSetupText } from './text.ts';

const HOURS_ID = 'clinical-setup-hours';

/** The platform's hours before a clinic chooses its own (spec criterion 21). */
const DEFAULT_HOURS = 24;

/** What waits for the clinical advisor, or is hidden by the platform, and who reviewed the rest. */
function Review({ read }: { read: ClinicalSettings }) {
  const text = useSetupText();
  const { version, hidden, reviewedOn } = read.platform;
  if (hidden)
    return (
      <Callout tone="warning" title={text('hiddenTitle')}>
        {text('hiddenText')}
      </Callout>
    );
  if (reviewedOn === null)
    return (
      <Callout tone="warning" title={text('unreviewedTitle', { version })}>
        {text('unreviewedText')}
      </Callout>
    );
  if (!read.ranges.some((r) => r.source === 'pending_review')) return null;
  return (
    <Callout tone="warning" title={text('pendingTitle')}>
      {text('pendingText')}
    </Callout>
  );
}

/** «مثال كما يظهر للطبيب»: the range changed last, else the adults' temperature. */
function Sample({
  read,
  draft,
  last,
}: {
  read: ClinicalSettings;
  draft: SetupDraft;
  last: string;
}) {
  const text = useSetupText();
  const range = read.ranges.find((r) => cellKey(r.vital, r.band) === last);
  if (range === undefined) return null;
  const cell = cellOf(range, draft);
  if (cell.problem !== null)
    return (
      <p data-testid="sample-waits" className="m-0 text-caption leading-body text-text-muted">
        {text('sampleWaits')}
      </p>
    );
  const bounds = cell.restored
    ? restoredRange(read, range.vital, range.band)
    : (cell.bounds ?? range);
  const { low, high } = bounds ?? { low: null, high: null };
  if (low === null || high === null) return null;
  const sample = sampleOf(range.vital, { low, high });
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="text-caption leading-body text-text-muted">{text('sample')}</span>
      <div data-testid="sample-tile" className="w-(--shifa-width-60) max-w-full">
        <VitalTile
          label={text(RANGED_WORD[range.vital])}
          value={sample.value}
          unit={unitOf(range.vital)}
          mark={sample.mark}
        />
      </div>
      <span className="text-caption leading-body text-text-muted">
        {text('sampleRange', { low: plain(low), high: plain(high) })}
      </span>
    </div>
  );
}

function Leave({ dirty }: { dirty: boolean }) {
  const text = useSetupText();
  const blocker = useBlocker({
    shouldBlockFn: ({ next }) => dirty && next.pathname !== '/sign-in',
    enableBeforeUnload: () => dirty,
    withResolver: true,
  });
  return (
    <AlertDialog
      open={blocker.status === 'blocked'}
      onOpenChange={(open) => {
        if (!open) blocker.reset?.();
      }}
    >
      <AlertDialogContent tone="danger" title={text('leaveTitle')} description={text('leaveText')}>
        <AlertDialogCancel>{text('leaveStay')}</AlertDialogCancel>
        <AlertDialogAction onAction={() => blocker.proceed?.()}>
          {text('leaveGo')}
        </AlertDialogAction>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function SetupForm({
  tenantId,
  read,
  readOnly,
  reload,
}: {
  tenantId: string;
  read: ClinicalSettings;
  readOnly: boolean;
  /** Reads again; the form starts over from the answer. */
  reload: () => Promise<unknown>;
}) {
  const text = useSetupText();
  const toast = useToast();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<SetupDraft>(EMPTY_DRAFT);
  const [last, setLast] = useState('temperature:adult');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<ReactNode>(null);
  const [log, setLog] = useState(false);
  const { body, count, errors } = changesOf(read, draft);
  const dirty = count > 0 || errors.length > 0;
  // Nothing typed while a save is on its way would be in it, and the answer redraws the form.
  const locked = readOnly || busy;
  const temperature = read.limits.find((l) => l.vital === 'temperature');
  const { platform } = read;

  const onCell = (vital: RangedVital, band: VitalBand, cell: CellDraft | undefined) => {
    const key = cellKey(vital, band);
    setNotice(null);
    setLast(key);
    setDraft((held) => {
      const others = Object.entries(held.cells).filter(([other]) => other !== key);
      const cells = cell === undefined ? others : [...others, [key, cell] as const];
      return { ...held, cells: Object.fromEntries(cells) };
    });
  };
  const stored = (next: ClinicalSettings) => {
    queryClient.setQueryData(setupKey(tenantId), next);
  };
  const showFirstError = () => {
    const [key] = errors;
    if (key === undefined) return;
    const holder = document.getElementById(key === HOURS_KEY ? HOURS_ID : cellId(key));
    const box =
      holder?.querySelector('input[aria-invalid="true"]') ?? holder?.querySelector('input');
    if (box instanceof HTMLElement) box.focus();
  };

  function stale(change: ErrorBody['stale']): void {
    const at = change?.updatedAt;
    const time =
      at === undefined
        ? null
        : `${dateOn(at, DEFAULT_TIME_ZONE)} ${wallClock(at, DEFAULT_TIME_ZONE)}`;
    const name = change?.updatedByName ?? null;
    setNotice(
      <Callout
        tone="warning"
        title={text('staleTitle')}
        action={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void reload();
            }}
          >
            {text('reload')}
          </Button>
        }
      >
        {time === null
          ? text('staleNoTime')
          : name === null
            ? text('staleByNoName', { time })
            : text('staleBy', { name, time })}
      </Callout>,
    );
  }

  async function save(): Promise<void> {
    if (body === null || busy) return;
    setBusy(true);
    setNotice(null);
    const result = await clinicalResult(() =>
      shell.api.PUT('/clinical/settings', {
        body: { clinicId: tenantId, expectVersion: read.version, ...body },
      }),
    );
    // Signed out or in another clinic meanwhile: the answer is nobody's here.
    if (!isClinicOf(queryClient, tenantId)) return;
    setBusy(false);
    if (result.kind === 'ok') {
      toast.show({ type: 'success', title: text('savedTitle'), description: text('savedText') });
      stored(result.value);
      return;
    }
    if (result.kind === 'refused' && result.code === 'stale') {
      stale(result.error.stale);
      return;
    }
    setNotice(
      <Callout tone="danger" title={text('saveFailedTitle')}>
        {text(result.kind === 'refused' ? 'saveRefused' : 'saveFailedText')}
      </Callout>,
    );
  }

  return (
    <>
      <NewVersion
        read={read}
        tenantId={tenantId}
        dirty={dirty}
        readOnly={readOnly}
        onAccepted={stored}
        onStale={() => void reload()}
      />
      <Panel
        data-testid="ranges"
        title={text('rangesTitle')}
        caption={text('rangesText', {
          low: plain(temperature?.min ?? ''),
          high: plain(temperature?.max ?? ''),
        })}
        action={
          <Button
            variant="ghost"
            size="sm"
            startIcon="clock"
            onClick={() => {
              setLog(true);
            }}
          >
            {text('log')}
          </Button>
        }
      >
        <Review read={read} />
        <RangesTable read={read} draft={draft} readOnly={locked} onCell={onCell} />
        <Sample read={read} draft={draft} last={last} />
        {platform.reviewedOn !== null && (
          <p className="m-0 text-caption leading-body text-text-muted">
            {text('reviewedBy', {
              version: platform.version,
              name: platform.reviewedByName ?? '',
              date: dateOn(`${platform.reviewedOn}T12:00:00.000Z`, DEFAULT_TIME_ZONE),
            })}
          </p>
        )}
        <p className="m-0 text-caption leading-body text-text-muted">{text('newOnly')}</p>
      </Panel>
      <Panel
        data-testid="unsigned-hours"
        title={text('unsignedTitle')}
        caption={text('unsignedText')}
        action={
          <Link to="/visits/unsigned" className={buttonLinkClass('ghost')}>
            {text('unsignedOpen')}
          </Link>
        }
      >
        <div id={HOURS_ID} className="contents">
          <DecimalField
            className="max-w-(--shifa-width-60)"
            label={text('unsignedLabel')}
            unit={text('unsignedUnit')}
            value={draft.hours ?? String(read.unsignedAfterHours)}
            {...HOURS_RULES}
            disabled={locked}
            hint={text('unsignedHint', { hours: DEFAULT_HOURS })}
            {...(draft.hours === ''
              ? {
                  error: text('unsignedRange', {
                    min: CLINICAL_SETTING_RULES.unsignedHoursMin,
                    max: CLINICAL_SETTING_RULES.unsignedHoursMax,
                  }),
                }
              : {})}
            onValueChange={(hours) => {
              setNotice(null);
              setDraft((held) => ({ ...held, hours }));
            }}
          />
        </div>
      </Panel>
      {/* Offline the changes stay, waiting for the connection; support changes nothing. */}
      {dirty && (
        <section
          aria-label={text('saveRegion')}
          data-testid="save-bar"
          className="sticky bottom-0 z-1 -mx-4 flex flex-wrap items-center gap-3 border-t border-border-default bg-bg-surface px-4 py-3 md:mx-0 md:rounded-surface md:border"
        >
          {/* In the bar, so an answer is seen wherever the page is scrolled to. */}
          {notice !== null && <div className="basis-full">{notice}</div>}
          <span role="status" className="min-w-0 basis-full text-data leading-body sm:flex-1">
            {errors.length > 0
              ? text('errors', { count: errors.length })
              : text('dirty', { count })}
          </span>
          {errors.length > 0 && (
            <Button variant="ghost" onClick={showFirstError}>
              {text('errorShow')}
            </Button>
          )}
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => {
              setDraft(EMPTY_DRAFT);
              setNotice(null);
            }}
          >
            {text('discard')}
          </Button>
          <Button
            variant="primary"
            startIcon="check"
            loading={busy}
            disabled={body === null || readOnly}
            onClick={() => void save()}
          >
            {text('save')}
          </Button>
        </section>
      )}
      {log && (
        <LogDrawer
          tenantId={tenantId}
          onClose={() => {
            setLog(false);
          }}
        />
      )}
      <Leave dirty={dirty} />
    </>
  );
}
