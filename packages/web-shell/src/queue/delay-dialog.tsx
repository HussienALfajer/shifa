// «تأخير الطبيب» (A-05-11, and A-09-06 as the owner approved `A09Delay` on 2026-12-24): the minutes from
// ready ones or typed, the reason, and who would be told of so much delay and how, before anything is
// written; then «سجّل وأبلغ» or without telling. After it, what began: the ones to send by hand and
// the ones to call now, with their numbers (component state only). Clearing a delay people heard of
// asks whether they are told that it is over.
import {
  Button,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  NumberInput,
  Select,
  ToggleChip,
} from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useSignedIn } from '../account/data.ts';
import { useOnline } from '../appointments/book/use-booking.ts';
import { telUrl } from '../appointments/links.ts';
import { joined } from '../appointments/text.ts';
import { wallClock } from '../appointments/time.ts';
import { isSupport } from '../guard.ts';
import { DelayAudienceBox } from '../messaging/delay-audience.tsx';
import { useDelayAudience } from '../messaging/delay-data.ts';
import { rereadMessaging, sendsMessages } from '../messaging/reception-data.ts';
import { isolated, useMessagingText } from '../messaging/text.ts';
import { nationalPhone } from '../patients/format.ts';
import { type DelayReason, QUEUE_LIMITS } from './data.ts';
import type { Ask, AskAnswers, DelayDone } from './dialogs.tsx';
import { DELAY_REASON_WORD, useQueueText } from './text.ts';

const PRESETS = [5, 10, 15, 20, 30, 45, 60, 90];

const REASONS: readonly DelayReason[] = ['late_start', 'emergency_case', 'long_procedure', 'other'];

type DelayAsk = Extract<Ask, { kind: 'delay' }>;
/** What the server began; `minutes` of a delay that was recorded. */
type Shown = DelayDone & { cleared: boolean; minutes: number | null };

export function DelayDialog({
  ask,
  answers,
  onClose,
}: {
  ask: DelayAsk;
  answers: AskAnswers;
  onClose: () => void;
}) {
  const queue = useQueueText();
  const text = useMessagingText();
  const session = useSignedIn();
  const queryClient = useQueryClient();
  const online = useOnline();
  const [minutes, setMinutes] = useState<number | null>(ask.minutes ?? 15);
  const [reason, setReason] = useState<DelayReason>(ask.reason ?? 'late_start');
  const [undoing, setUndoing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<Shown | null>(null);
  const valid =
    minutes !== null && minutes >= QUEUE_LIMITS.delayMin && minutes <= QUEUE_LIMITS.delayMax;
  const tells = online && sendsMessages(session) && !isSupport(session);
  const tenantId = session?.tenantId ?? '';
  const audience = useDelayAudience(
    tenantId,
    ask.queueId,
    tells && !undoing && result === null && valid ? minutes : null,
  );
  // Of another number of minutes: shown until the new answer, never acted on.
  const known = audience.data !== undefined && !audience.isPlaceholderData ? audience.data : null;
  const people = tells && known?.eventOn === true ? known.total : 0;

  // The card says it of the newest delay only; an earlier one may have been told of too.
  const toldAny = ask.told || (tells && (audience.data?.alreadyTold ?? 0) > 0);
  const asking = tells && valid && !ask.told && audience.isFirst;

  async function run(which: string, cleared: boolean, send: () => Promise<DelayDone | null>) {
    setBusy(which);
    try {
      const done = await send();
      if (done) {
        setResult({ ...done, cleared, minutes: which === 'started' || cleared ? null : minutes });
        rereadMessaging(queryClient, tenantId);
      }
    } finally {
      setBusy(null);
    }
  }
  const save = (notify: boolean) => {
    if (minutes === null) return;
    void run(notify ? 'tell' : 'quiet', false, () =>
      answers.delay({ minutes, reason, ...(notify ? { notify } : {}) }),
    );
  };
  const clear = (notify: boolean) =>
    void run(notify ? 'tell' : 'quiet', true, () => answers.clearDelay(notify));
  const close = (open: boolean) => {
    if (!open) onClose();
  };

  if (result) return <DelayResult result={result} ask={ask} onClose={onClose} />;

  if (undoing) {
    return (
      <Dialog open onOpenChange={close}>
        <DialogContent title={text('delayUndoTitle')} description={text('delayUndoText')}>
          <ul className="m-0 flex flex-col gap-2 ps-5 text-data leading-body">
            {tells && <li>{text('delayUndoTold')}</li>}
            <li>{text('delayUndoWaiting')}</li>
          </ul>
          <DialogActions>
            <Button
              variant="ghost"
              disabled={busy !== null}
              onClick={() => {
                setUndoing(false);
              }}
            >
              {text('back')}
            </Button>
            <Button
              variant={tells ? 'secondary' : 'primary'}
              loading={busy === 'quiet'}
              disabled={busy !== null}
              onClick={() => {
                clear(false);
              }}
            >
              {text('delayUndoQuiet')}
            </Button>
            {tells && (
              <Button
                variant="primary"
                loading={busy === 'tell'}
                disabled={busy !== null}
                onClick={() => {
                  clear(true);
                }}
              >
                {text('delayUndoTell')}
              </Button>
            )}
          </DialogActions>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open onOpenChange={close}>
      <DialogContent
        title={queue('delayTitle', { name: ask.doctor })}
        description={text('delayCaption', { hours: ask.hours })}
      >
        <div role="group" aria-label={text('delayMinutesGroup')} className="grid grid-cols-4 gap-2">
          {PRESETS.map((count) => (
            <ToggleChip
              key={count}
              pressed={minutes === count}
              className="min-h-(--shifa-size-control-md) justify-center rounded-control"
              onClick={() => {
                setMinutes(count);
              }}
            >
              {text('delayPreset', { count })}
            </ToggleChip>
          ))}
        </div>
        {!ask.hasDelay && (
          <Button
            variant="ghost"
            size="sm"
            className="self-start"
            disabled={busy !== null}
            onClick={() => {
              void run('started', false, () => answers.delay({ started: true, reason }));
            }}
          >
            {queue('delayStartedNow')}
          </Button>
        )}
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
          <NumberInput
            label={text('delayOther')}
            hint={queue('delayMinutesHint', {
              min: QUEUE_LIMITS.delayMin,
              max: QUEUE_LIMITS.delayMax,
            })}
            unit={text('minutesUnit')}
            min={QUEUE_LIMITS.delayMin}
            max={QUEUE_LIMITS.delayMax}
            step={5}
            value={minutes}
            onValueChange={setMinutes}
          />
          <Select
            label={queue('delayReasonLabel')}
            items={REASONS.map((r) => ({ value: r, label: queue(DELAY_REASON_WORD[r]) }))}
            value={reason}
            onValueChange={(v) => {
              const next = REASONS.find((r) => r === v);
              if (next) setReason(next);
            }}
          />
        </div>
        {tells && valid && (
          <DelayAudienceBox audience={audience} again={ask.told} timeZone={ask.timeZone} />
        )}
        {!online && sendsMessages(session) && (
          <p className="m-0 text-caption leading-body text-text-muted">
            {text('delayOfflineText')}
          </p>
        )}
        <DialogActions>
          {ask.hasDelay ? (
            <Button
              variant="ghost"
              disabled={busy !== null || asking}
              onClick={() => {
                if (toldAny) setUndoing(true);
                else clear(false);
              }}
            >
              {text('delayUndo')}
            </Button>
          ) : null}
          <DialogClose variant="ghost">{text('back')}</DialogClose>
          <Button
            variant={people > 0 ? 'secondary' : 'primary'}
            loading={busy === 'quiet'}
            disabled={!valid || busy !== null}
            onClick={() => {
              save(false);
            }}
          >
            {people > 0 ? text('delayQuiet') : text('delayOnly')}
          </Button>
          {people > 0 && (
            <Button
              variant="primary"
              startIcon="share"
              loading={busy === 'tell'}
              disabled={!valid || busy !== null}
              onClick={() => {
                save(true);
              }}
            >
              {text('delayAndTell', { count: people })}
            </Button>
          )}
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}

function DelayResult({
  result,
  ask,
  onClose,
}: {
  result: Shown;
  ask: DelayAsk;
  onClose: () => void;
}) {
  const text = useMessagingText();
  const navigate = useNavigate();
  const { automatic, manual, callList } = result.told;
  const row = 'flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3';
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={text(result.cleared ? 'delayResultClearedTitle' : 'delayResultTitle')}
        description={joined(
          ask.doctor,
          result.minutes === null ? '' : text('delayPreset', { count: result.minutes }),
          text('delayResultText', { count: result.affectedCount }),
        )}
      >
        {automatic + manual + callList.length === 0 ? (
          <p className="m-0 text-data leading-body">{text('delayResultNone')}</p>
        ) : (
          <div
            data-testid="delay-told"
            className="flex flex-col divide-y divide-border-default rounded-control border border-border-default text-data leading-body"
          >
            {automatic > 0 && (
              <div className={row}>{text('delayResultAutomatic', { count: automatic })}</div>
            )}
            {manual > 0 && (
              <div className={row}>
                <span className="min-w-0 flex-1">
                  {text('delayResultManual', { count: manual })}
                </span>
                <Button
                  size="sm"
                  startIcon="share"
                  onClick={() => {
                    onClose();
                    void navigate({ to: '/messages' });
                  }}
                >
                  {text('openList')}
                </Button>
              </div>
            )}
            {callList.length > 0 && (
              <div className="px-4 py-2 text-caption font-medium text-text-muted">
                {text('delayResultCall')}
              </div>
            )}
            {callList.map((person) => (
              <div key={person.appointmentId} className={row}>
                <span className="flex min-w-0 flex-1 flex-col">
                  <strong className="font-semibold break-words">{person.name}</strong>
                  <span className="text-caption text-text-muted">
                    {wallClock(person.startsAt, ask.timeZone)}
                    {person.phone !== null && ` · ${isolated(nationalPhone(person.phone))}`}
                  </span>
                </span>
                {person.phone !== null && (
                  <Button
                    size="sm"
                    startIcon="phone"
                    aria-label={text('callName', { name: person.name })}
                    onClick={() => {
                      if (person.phone !== null) window.location.href = telUrl(person.phone);
                    }}
                  >
                    {text('call')}
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
        <DialogActions>
          <Button variant="primary" onClick={onClose}>
            {text('ok')}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
