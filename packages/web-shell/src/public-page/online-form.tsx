// A doctor's online rules in one branch (slice A-11a-03; `A11Online`, approved 2026-12-24; spec A-11a
// criteria 45, 46): on or off, the fields, one save for the rules and what a patient brings. Off is
// asked about and saved at once, with how many bookings stay.
import { Button, Callout, Switch } from '@shifa/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useSignedIn } from '../account/data.ts';
import { clinicalResult } from '../clinical/data.ts';
import { Panel } from '../clinical/panel.tsx';
import { useShell } from '../providers.tsx';
import { Confirm } from './confirm.tsx';
import {
  FRESH,
  type OnlineRule,
  onlineRulesKey,
  type Refused,
  refusedOf,
  useCommandId,
} from './data.ts';
import { RefusedNote, useChangeable } from './frame.tsx';
import {
  broughtOf,
  draftOf,
  fieldsOf,
  isDirty,
  isSound,
  type OnlineDraft,
  problemsOf,
  rulesChanged,
} from './online-draft.ts';
import {
  bringVersion,
  dropped,
  edited,
  type OnlineEdits,
  ruleVersion,
  saidAgain,
  viewOf,
} from './online-edits.ts';
import { OnlineFields } from './online-fields.tsx';
import { type PublicPageText, titled, usePublicPageText } from './text.ts';

export const modeWord = (text: PublicPageText, rule: OnlineRule): string =>
  text(
    rule.modes.length === 2
      ? 'onlineBoth'
      : rule.modes.includes('queue')
        ? 'onlineQueue'
        : 'onlineSlots',
  );

function OffDialog({
  rule,
  busy,
  refused,
  onGo,
  onClose,
}: {
  rule: OnlineRule;
  busy: boolean;
  refused: Refused | null;
  onGo: () => void;
  onClose: () => void;
}) {
  const text = usePublicPageText();
  const { shell } = useShell();
  const tenantId = useSignedIn()?.tenantId ?? '';
  const stays = useQuery({
    queryKey: [...onlineRulesKey(tenantId), 'count', rule.scheduleId],
    queryFn: async () => {
      const { data } = await shell.api.GET('/booking/online-rules/{scheduleId}/online-count', {
        params: { path: { scheduleId: rule.scheduleId } },
      });
      if (!data) throw new Error('GET online-count failed');
      return data;
    },
    ...FRESH,
  });
  const { booked = 0, requests = 0 } = stays.data ?? {};
  return (
    <Confirm
      title={text('offAskTitle')}
      about={`${titled(text, rule.doctor.name)} · ${rule.branch.name}`}
      action={text('offGo')}
      danger
      busy={busy}
      refused={refused}
      onGo={onGo}
      onClose={onClose}
    >
      <p className="m-0">{text('offAskNone')}</p>
      {/* A count that could not be read holds nothing back: what is booked stays either way. */}
      {stays.data === undefined ? (
        <p className="m-0">{text('offAskUnknown')}</p>
      ) : (
        (booked > 0 || requests > 0) && (
          <p className="m-0">
            {[
              ...(booked > 0 ? [text('offAskBooked', { count: booked })] : []),
              ...(requests > 0 ? [text('offAskRequests', { count: requests })] : []),
            ].join(' ')}
          </p>
        )
      )}
    </Confirm>
  );
}

type Said = 'saved' | 'bringFailed' | Refused;

export function OnlineForm({
  rule,
  edits,
  writesBring,
  onEdits,
  onSaved,
}: {
  rule: OnlineRule;
  edits: OnlineEdits;
  writesBring: boolean;
  onEdits: (next: (now: OnlineEdits) => OnlineEdits) => void;
  /** The rules are read again, then what is still typed. */
  onSaved: (rule: OnlineRule | null, next: (now: OnlineEdits) => OnlineEdits) => Promise<void>;
}) {
  const text = usePublicPageText();
  const { shell } = useShell();
  const locked = !useChangeable();
  const command = useCommandId();
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [said, setSaid] = useState<Said | null>(null);
  const now = viewOf(rule, edits);
  const problems = problemsOf(now);
  const dirty = isDirty(rule, now);
  const listed = rule.listing.listed;

  const change = (next: Partial<OnlineDraft>) => {
    setSaid(null);
    onEdits((all) => edited(all, rule, next));
  };

  /** `off`: the rule as it is kept, switched off; what else was typed is dropped with it. */
  const save = async (typed: OnlineDraft, off = false) => {
    setBusy(true);
    setSaid(null);
    const { scheduleId } = rule;
    const version = off ? rule.version : ruleVersion(rule, edits);
    let saved: OnlineRule | null = null;
    if (rulesChanged(rule, typed)) {
      const fields = fieldsOf(rule, typed);
      const result = await clinicalResult(() =>
        shell.api.PUT('/booking/online-rules/{scheduleId}', {
          params: { path: { scheduleId } },
          body: {
            commandId: command.of([scheduleId, version, fields]),
            expectVersion: version,
            ...fields,
          },
        }),
      );
      if (result.kind !== 'ok') {
        const why = refusedOf(result);
        setSaid(why);
        if (why !== 'lost') {
          command.settled();
          setAsking(false);
          await onSaved(null, (all) => (why === 'stale' ? dropped(all, rule, 'rule') : all));
        }
        setBusy(false);
        return;
      }
      saved = result.value;
    }
    let brought = true;
    for (const { type, bring } of writesBring ? broughtOf(rule, typed) : []) {
      const result = await clinicalResult(() =>
        shell.api.PUT('/booking/types/{typeId}/bring', {
          params: { path: { typeId: type.id } },
          // Its own text and version: saved again after a lost answer, it is the same words.
          body: {
            commandId: crypto.randomUUID(),
            expectVersion: bringVersion(type, edits),
            bring,
          },
        }),
      );
      if (result.kind !== 'ok') brought = false;
    }
    command.settled();
    await onSaved(saved, (all) =>
      brought ? dropped(all, rule, off ? 'rule' : 'all') : saidAgain(all, rule),
    );
    setSaid(brought ? 'saved' : 'bringFailed');
    setAsking(false);
    setBusy(false);
  };

  return (
    <div className="flex min-w-0 flex-col gap-5">
      {said === 'saved' && (
        <Callout tone="success" icon="check-circle" title={text('onlineSavedTitle')}>
          {text('onlineSavedText')}
        </Callout>
      )}
      <Panel
        title={titled(text, rule.doctor.name)}
        caption={`${rule.branch.name} · ${modeWord(text, rule)}`}
        action={
          <Switch
            checked={now.on}
            disabled={locked || busy}
            onCheckedChange={(on) => {
              if (!on && rule.on) {
                setSaid(null);
                setAsking(true);
              } else change({ on });
            }}
          >
            {text(now.on ? 'onlineSwitchOn' : 'onlineSwitchOff')}
          </Switch>
        }
        data-testid="online-rule"
      >
        {!listed && (
          <Callout tone="warning" icon="eye-slash" title={text('onlineNotListedTitle')}>
            {text('onlineNotListedText')}
          </Callout>
        )}
        {!now.on && listed && <p className="m-0 text-data leading-body">{text('onlineOffText')}</p>}
        {now.on && (
          <OnlineFields
            rule={rule}
            draft={now}
            problems={problems}
            locked={locked || busy}
            writesBring={writesBring}
            onChange={change}
          />
        )}
        {said === 'bringFailed' && (
          <Callout tone="danger" title={text('bringFailedTitle')}>
            {text('bringFailedText')}
          </Callout>
        )}
        {said !== null && said !== 'saved' && said !== 'bringFailed' && !asking && (
          <RefusedNote why={said} />
        )}
        <div className="flex flex-wrap items-center gap-3 border-t border-border-default pt-4">
          <Button
            variant="primary"
            loading={busy && !asking}
            disabled={locked || !dirty || (now.on && !isSound(problems))}
            onClick={() => void save(now)}
          >
            {text('save')}
          </Button>
          {dirty && (
            <>
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  setSaid(null);
                  onEdits((all) => dropped(all, rule, 'all'));
                }}
              >
                {text('discard')}
              </Button>
              <span className="text-caption leading-body text-text-muted">{text('unsaved')}</span>
            </>
          )}
        </div>
      </Panel>
      {asking && (
        <OffDialog
          rule={rule}
          busy={busy}
          refused={said === 'saved' || said === 'bringFailed' ? null : said}
          // Off alone is saved: what else was typed cannot be read while it is off.
          onGo={() => void save({ ...draftOf(rule), on: false }, true)}
          onClose={() => {
            setSaid(null);
            setAsking(false);
          }}
        />
      )}
    </div>
  );
}
