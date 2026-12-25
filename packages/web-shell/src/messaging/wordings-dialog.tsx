// The wordings of one message (slice A-09-05; drawing `A09Events`, states `edit`, `missing`, `link`,
// `long`, `restoreAsk`; spec A-09 criterion 5): several ways to say the same thing, each with its live
// sample. What may not be saved is said by the very function the server refuses with
// (`wordingFault`), and the sample is drawn by the one that builds the message (`messageText`).
import {
  EVENT_PLACEHOLDERS,
  type MessagePlaceholderKey,
  type MessageValues,
  messageText,
  PLACEHOLDER_WORDS,
  wordingFault,
} from '@shifa/contracts';
import {
  Button,
  Callout,
  Dialog,
  DialogActions,
  DialogContent,
  MessageBubble,
  Textarea,
  ToggleChip,
} from '@shifa/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useOnline } from '../appointments/book/use-booking.ts';
import { PageFailed, PageLoading } from '../clinical/printing/page-parts.tsx';
import { useShell } from '../providers.tsx';
import {
  type MessageEvent,
  type MessageWordings,
  useCommand,
  useWordings,
  wordingsKey,
} from './data.ts';
import { RefusalCallout } from './parts.tsx';
import { type MessagingText, useMessagingText } from './text.ts';

const slot = (key: MessagePlaceholderKey) => `{${PLACEHOLDER_WORDS[key]}}`;

/** Why this wording cannot be saved, in words; null for a good one. */
export function faultText(
  text: MessagingText,
  event: MessageEvent,
  wording: string,
  max: number,
): string | null {
  if (wording.trim() === '') return text('edEmpty');
  switch (wordingFault(event, wording.trim())) {
    case null:
      return null;
    case 'too_long':
      return text('edTooLong', { max });
    case 'link_not_allowed':
      return text('edLink');
    case 'unknown_placeholder':
      return text('edUnknown');
    case 'placeholder_missing': {
      const missing = Object.entries(EVENT_PLACEHOLDERS[event])
        .filter(([, need]) => need === 'required')
        .map(([key]) => key as MessagePlaceholderKey)
        .filter((key) => !wording.includes(slot(key)))
        .map((key) => PLACEHOLDER_WORDS[key]);
      return text('edMissing', { names: missing.join('، ') });
    }
  }
}

interface Props {
  tenantId: string;
  event: MessageEvent;
  /** The event's name («تذكير قبل الموعد بيوم»). */
  name: string;
  /** A support session reads. */
  readOnly: boolean;
  onSaved: () => void;
  onClose: () => void;
}

export function WordingsDialog(props: Props) {
  const text = useMessagingText();
  const read = useWordings(props.tenantId, props.event);
  /** Something typed is not saved: closing asks first. */
  const [dirty, setDirty] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const count = read.data?.items.length;
  const close = () => {
    if (dirty && !leaving) setLeaving(true);
    else props.onClose();
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        title={text('eventWordingsOf', { name: props.name })}
        {...(count === undefined ? {} : { description: text('edText', { count }) })}
        closeLabel={text('close')}
        className="w-auto max-w-fit"
      >
        <div
          className="flex max-w-full flex-col gap-4"
          style={{ width: 'calc(var(--shifa-width-140) + var(--shifa-width-60))' }}
        >
          {leaving ? (
            <Question
              title={text('edDiscardTitle')}
              body={text('edDiscardText')}
              keep={text('edDiscardKeep')}
              go={text('edDiscardConfirm')}
              onKeep={() => {
                setLeaving(false);
              }}
              onGo={props.onClose}
            />
          ) : null}
          {read.data ? (
            // Kept while the question stands, so «أكمل الكتابة» finds every word.
            <div hidden={leaving} className="flex flex-col gap-4 [&[hidden]]:hidden">
              <Editor
                {...props}
                saved={read.data}
                reread={async () => (await read.refetch({ throwOnError: true })).data}
                onDirty={setDirty}
                onClose={close}
              />
            </div>
          ) : read.isError ? (
            <PageFailed title={text('eventsFailedTitle')} retry={() => void read.refetch()} />
          ) : (
            <PageLoading />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Question({
  title,
  body,
  keep,
  go,
  busy = false,
  onKeep,
  onGo,
}: {
  title: string;
  body: string;
  keep: string;
  go: string;
  busy?: boolean;
  onKeep: () => void;
  onGo: () => void;
}) {
  return (
    <Callout
      tone="warning"
      title={title}
      action={
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" disabled={busy} onClick={onKeep}>
            {keep}
          </Button>
          <Button size="sm" variant="danger" loading={busy} onClick={onGo}>
            {go}
          </Button>
        </div>
      }
    >
      {body}
    </Callout>
  );
}

function Editor({
  tenantId,
  event,
  readOnly,
  saved,
  reread,
  onDirty,
  onSaved,
  onClose,
}: Props & {
  saved: MessageWordings;
  /** The wordings as they are saved now; throws when they could not be read. */
  reread: () => Promise<MessageWordings | undefined>;
  onDirty: (dirty: boolean) => void;
}) {
  const text = useMessagingText();
  const { shell } = useShell();
  const queryClient = useQueryClient();
  const online = useOnline();
  const command = useCommand();
  const area = useRef<HTMLTextAreaElement>(null);
  const foot = useRef<HTMLDivElement>(null);
  const [base, setBase] = useState(saved);
  const [drafts, setDrafts] = useState<readonly string[]>(saved.items);
  const [at, setAt] = useState(0);
  const [restoring, setRestoring] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const [done, setDone] = useState<'saved' | 'restored' | null>(null);

  const draft = drafts[at] ?? '';
  const faults = drafts.map((d) => faultText(text, event, d, base.maxLength));
  const changed = drafts.some((d, i) => d !== base.items[i]);
  const own = base.items.some((d, i) => d !== base.original[i]) || base.version > 0;
  const locked = readOnly || !online;
  const sample = Object.fromEntries(base.sample.map((s) => [s.key, s.value])) as MessageValues;

  const write = (next: string) => {
    const all = drafts.map((d, i) => (i === at ? next : d));
    setDrafts(all);
    setDone(null);
    setRefused(null);
    onDirty(all.some((d, i) => d !== base.items[i]));
  };

  /** Puts it where the caret is; one already there is shown instead, never written twice. */
  const insert = (key: MessagePlaceholderKey) => {
    const word = slot(key);
    const box = area.current;
    const there = draft.indexOf(word);
    let from = there;
    if (there < 0) {
      const start = box?.selectionStart ?? draft.length;
      const end = box?.selectionEnd ?? start;
      const before = draft.slice(0, start);
      const gap = before === '' || /\s$/.test(before) ? '' : ' ';
      from = before.length + gap.length;
      write(`${before}${gap}${word}${draft.slice(end)}`);
    }
    requestAnimationFrame(() => {
      box?.focus();
      box?.setSelectionRange(there < 0 ? from + word.length : from, from + word.length);
    });
  };

  const take = (next: MessageWordings, how: 'saved' | 'restored') => {
    setBase(next);
    setDrafts(next.items);
    setAt((i) => Math.min(i, next.items.length - 1));
    setDone(how);
    onDirty(false);
    queryClient.setQueryData(wordingsKey(tenantId, event), next);
    onSaved();
  };

  async function save() {
    setRefused(null);
    const items = drafts.map((d) => d.trim());
    const outcome = await command.send(
      (commandId) =>
        shell.api.PUT('/messaging/events/{event}/wordings', {
          params: { path: { event } },
          body: { commandId, items, expectVersion: base.version },
        }),
      JSON.stringify(items),
    );
    if (outcome.kind === 'ok') take(outcome.data, 'saved');
    else if (outcome.code === 'stale') await catchUp();
    else setRefused(outcome.code);
  }

  /** Saved elsewhere, or by a save whose answer was lost: what is written here stays, over the new. */
  async function catchUp() {
    try {
      const now = await reread();
      if (!now) return;
      setBase(now);
      setRestoring(false);
      if (drafts.every((d, i) => d.trim() === now.items[i])) take(now, 'saved');
      else {
        onDirty(true);
        setRefused('stale');
      }
    } catch {
      setRefused('network');
    }
  }

  async function restore() {
    setRefused(null);
    const outcome = await command.send(
      (commandId) =>
        shell.api.POST('/messaging/events/{event}/wordings/restore', {
          params: { path: { event } },
          body: { commandId, expectVersion: base.version },
        }),
      'restore',
    );
    if (outcome.kind === 'ok') {
      setRestoring(false);
      take(outcome.data, 'restored');
    } else if (outcome.code === 'stale') await catchUp();
    else setRefused(outcome.code);
  }

  const fault = faults[at] ?? null;
  // On a phone the answer stands below what is seen: it comes into view with the buttons.
  useEffect(() => {
    if (done !== null || refused !== null || restoring) {
      foot.current?.scrollIntoView({ block: 'end' });
    }
  }, [done, refused, restoring]);
  return (
    <>
      <div role="group" aria-label={text('edForms')} className="flex flex-wrap gap-2">
        {drafts.map((_, i) => {
          const number = i + 1;
          const bad = faults[i] !== null;
          return (
            <ToggleChip
              // The forms keep their places.
              // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list
              key={i}
              pressed={i === at}
              icon={bad ? 'warning' : undefined}
              {...(bad ? { 'aria-label': text('edFormFaulty', { number }) } : {})}
              onClick={() => {
                setAt(i);
              }}
            >
              {text('edForm', { number })}
            </ToggleChip>
          );
        })}
      </div>
      <div className="grid items-start gap-5 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3">
          <Textarea
            ref={area}
            label={text('edForm', { number: at + 1 })}
            dir="auto"
            rows={4}
            disabled={readOnly}
            value={draft}
            onValueChange={write}
            hint={text('edCount', { count: draft.trim().length, max: base.maxLength })}
            error={fault ?? undefined}
          />
          {!readOnly && (
            <>
              <p className="m-0 text-caption leading-body text-text-muted">{text('edSlots')}</p>
              <div role="group" aria-label={text('edSlotsLabel')} className="flex flex-wrap gap-2">
                {base.placeholders.map((p) => (
                  <ToggleChip
                    key={p.key}
                    pressed={draft.includes(slot(p.key))}
                    onClick={() => {
                      insert(p.key);
                    }}
                  >
                    {`${PLACEHOLDER_WORDS[p.key]}${p.required ? ' *' : ''}`}
                  </ToggleChip>
                ))}
              </div>
            </>
          )}
        </div>
        <MessageBubble
          text={messageText(draft, sample)}
          note={text('edSample')}
          time={sample.time ?? undefined}
        />
      </div>
      <div ref={foot} className="flex flex-col gap-4">
        {done !== null && (
          <Callout tone="success" title={text(done === 'saved' ? 'edSaved' : 'edRestored')}>
            {text('edSavedText')}
          </Callout>
        )}
        <RefusalCallout code={refused}>
          {refused === 'stale' ? text('edStale') : undefined}
        </RefusalCallout>
        {restoring && (
          <Question
            title={text('edRestoreTitle')}
            body={text('edRestoreText')}
            keep={text('edRestoreKeep')}
            go={text('edRestoreConfirm')}
            busy={command.busy}
            onKeep={() => {
              setRestoring(false);
            }}
            onGo={() => void restore()}
          />
        )}
        <DialogActions>
          {!readOnly && own && (
            <Button
              variant="ghost"
              disabled={locked || restoring || command.busy}
              onClick={() => {
                setRestoring(true);
              }}
            >
              {text('edRestore')}
            </Button>
          )}
          <span className="hidden flex-1 md:block" />
          <Button variant="secondary" onClick={onClose}>
            {text(done !== null && !changed ? 'close' : 'edCancel')}
          </Button>
          {!readOnly && (
            <Button
              variant="primary"
              disabled={locked || !changed || faults.some((f) => f !== null) || restoring}
              loading={command.busy && !restoring}
              onClick={() => void save()}
            >
              {text('edSave')}
            </Button>
          )}
        </DialogActions>
      </div>
    </>
  );
}
