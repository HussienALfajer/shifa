// «الملاحق» of a signed visit and the dialog that writes one (slice A-07-11; `A07Addendum`; spec
// A-07 criteria 20, 38): a reason, the section it is about when there is one, the text, under the
// original with its author and time. It never changes once saved and is never kept on the device,
// so closing with text asks first; after a lost answer the same save goes again (one `commandId`
// per text), so an addendum is never written twice.
import { SIGNING_RULES } from '@shifa/contracts';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Badge,
  Button,
  Callout,
  Dialog,
  DialogActions,
  DialogContent,
  Input,
  Radio,
  RadioGroup,
  Select,
  Textarea,
  useToast,
} from '@shifa/ui';
import { useBlocker } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { useUnsaved } from '../../branch-change/unsaved.ts';
import { useShell } from '../../providers.tsx';
import { type AddendumReason, clinicalResult, type Visit } from '../data.ts';
import { Nothing, Panel } from '../panel.tsx';
import { dateOn, momentOn, REASON_WORD, sectionTitle, useClinicalText } from '../text.ts';

const REASONS = [
  { value: 'correction', hint: 'reasonCorrectionText' },
  { value: 'late_entry', hint: 'reasonLateText' },
  { value: 'result', hint: 'reasonResultText' },
  { value: 'other', hint: null },
] as const;

/** The whole visit, in the picker of sections. */
const WHOLE = 'whole';

export function AddendaCard({
  visit,
  online,
  onAdded,
}: {
  visit: Visit;
  online: boolean;
  /** Written: the visit is read again, with the section it is about marked. */
  onAdded: (write: () => Promise<boolean>) => Promise<boolean>;
}) {
  const text = useClinicalText();
  const [open, setOpen] = useState(false);
  const may = visit.allowed.includes('add_addendum');
  const { addenda } = visit;
  return (
    <Panel
      data-testid="visit-addenda"
      title={
        addenda.length === 0 ? text('addenda') : text('addendaCount', { count: addenda.length })
      }
      caption={text('addendaText')}
      action={
        may && (
          <Button
            variant="secondary"
            startIcon="plus"
            disabled={!online}
            onClick={() => {
              setOpen(true);
            }}
          >
            {text('addendumAdd')}
          </Button>
        )
      }
    >
      {addenda.length === 0 ? (
        <Nothing>{text('addendaNone')}</Nothing>
      ) : (
        <ol className="m-0 flex list-none flex-col gap-3 p-0">
          {addenda.map((a) => (
            <li
              key={a.id}
              className="flex flex-col gap-2 rounded-control border border-border-default bg-bg-surface-raised p-3"
            >
              <span className="flex flex-wrap items-center gap-2 text-caption leading-body text-text-muted">
                <Badge tone="outline">{text(REASON_WORD[a.reason])}</Badge>
                {[
                  ...(a.linkId === null
                    ? []
                    : [text('onSectionShown', { section: sectionTitle(text, a.linkId) })]),
                  a.author.name,
                  momentOn(a.at, visit),
                ].join(' · ')}
              </span>
              {a.otherReason !== null && (
                <span className="text-caption leading-body text-text-muted">
                  {text('otherReasonShown', { reason: a.otherReason })}
                </span>
              )}
              <p dir="auto" className="m-0 text-body leading-body break-words whitespace-pre-wrap">
                {a.text}
              </p>
            </li>
          ))}
        </ol>
      )}
      {!may && !visit.supportSession && <Nothing>{text('addendaDoctors')}</Nothing>}
      {open && (
        <AddendumDialog
          visit={visit}
          onAdded={onAdded}
          onClose={() => {
            setOpen(false);
          }}
        />
      )}
    </Panel>
  );
}

interface Form {
  reason: AddendumReason | null;
  other: string;
  linkId: string;
  body: string;
}

type Failure = 'lost' | 'refused';

function AddendumDialog({
  visit,
  onAdded,
  onClose,
}: {
  visit: Visit;
  onAdded: (write: () => Promise<boolean>) => Promise<boolean>;
  onClose: () => void;
}) {
  const text = useClinicalText();
  const toast = useToast();
  const { shell } = useShell();
  const online = useOnline();
  const [form, setForm] = useState<Form>({ reason: null, other: '', linkId: WHOLE, body: '' });
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [asking, setAsking] = useState(false);
  const commandId = useRef(crypto.randomUUID());
  const change = (part: Partial<Form>) => {
    // Another text is another addendum: a lost one that did land stays the first.
    commandId.current = crypto.randomUUID();
    setForm((f) => ({ ...f, ...part }));
    setFailure(null);
  };
  const body = form.body.trim();
  const other = form.other.trim();
  // Every way out asks, the menu and «رجوع» of the browser too; a session that ended does not.
  useUnsaved({ unsaved: () => body !== '' });
  const blocker = useBlocker({
    shouldBlockFn: ({ next }) => next.pathname !== '/sign-in' && body !== '',
    enableBeforeUnload: () => body !== '',
    withResolver: true,
  });
  const leaving = blocker.status === 'blocked';
  const close = () => {
    if (busy) return;
    if (body !== '') setAsking(true);
    else onClose();
  };
  const missing = {
    reason: form.reason === null,
    other: form.reason === 'other' && other === '',
    body: body === '',
  };

  const save = async () => {
    setTried(true);
    const { reason } = form;
    if (reason === null || missing.other || missing.body) return;
    setBusy(true);
    setFailure(null);
    const saved = await onAdded(async () => {
      const result = await clinicalResult(() =>
        shell.api.POST('/clinical/visits/{id}/addenda', {
          params: { path: { id: visit.id } },
          body: {
            commandId: commandId.current,
            reason,
            text: body,
            ...(reason === 'other' ? { otherReason: other } : {}),
            ...(form.linkId === WHOLE ? {} : { linkId: form.linkId }),
          },
        }),
      );
      if (result.kind === 'ok') return true;
      setFailure(result.kind === 'noAnswer' ? 'lost' : 'refused');
      return false;
    });
    setBusy(false);
    if (!saved) return;
    toast.show({
      type: 'success',
      title: text('addendumSaved'),
      description: text('addendumSavedText'),
    });
    onClose();
  };

  return (
    <>
      <Dialog
        open
        onOpenChange={(open) => {
          if (!open) close();
        }}
      >
        <DialogContent
          title={text('addendumTitle', { date: dateOn(visit.createdAt, visit.timeZone) })}
          description={text('addendumText', {
            name: visit.patient.displayName,
            number: String(visit.patient.fileNumber),
          })}
        >
          <div className="flex flex-col gap-4">
            {!visit.own && (
              <Callout tone="info" title={text('addendumOtherTitle', { name: visit.doctor.name })}>
                {text('addendumOtherText')}
              </Callout>
            )}
            {!online && (
              <Callout tone="warning" icon="wifi-slash" title={text('offlineTitle')}>
                {text('addendumOfflineText')}
              </Callout>
            )}
            {failure !== null && online && (
              <Callout tone="danger" title={text('addendumFailedTitle')}>
                {text(failure === 'lost' ? 'addendumFailedText' : 'addendumRefusedText')}
              </Callout>
            )}
            <RadioGroup
              label={text('reason')}
              required
              orientation="horizontal"
              value={form.reason}
              disabled={busy}
              onValueChange={(value) => {
                const next = REASONS.find((r) => r.value === value);
                if (next) change({ reason: next.value });
              }}
              {...(tried && missing.reason ? { error: text('reasonMissing') } : {})}
            >
              {REASONS.map(({ value, hint }) => (
                <Radio
                  key={value}
                  value={value}
                  {...(hint === null ? {} : { description: text(hint) })}
                >
                  {text(REASON_WORD[value])}
                </Radio>
              ))}
            </RadioGroup>
            {form.reason === 'other' && (
              <Input
                label={text('otherReason')}
                required
                value={form.other}
                maxLength={SIGNING_RULES.otherReasonMax}
                disabled={busy}
                hint={text('otherReasonHint')}
                onValueChange={(value) => {
                  change({ other: value });
                }}
                {...(tried && missing.other ? { error: text('otherReasonMissing') } : {})}
              />
            )}
            <Select
              label={text('onSection')}
              value={form.linkId}
              disabled={busy}
              items={[
                { value: WHOLE, label: text('wholeVisit') },
                ...visit.sections.map((s) => ({
                  value: s.linkId,
                  label: sectionTitle(text, s.linkId),
                })),
              ]}
              onValueChange={(value) => {
                change({ linkId: value ?? WHOLE });
              }}
            />
            <Textarea
              label={text('addendumBody')}
              required
              dir="auto"
              value={form.body}
              maxLength={SIGNING_RULES.addendumMax}
              disabled={busy}
              hint={text('addendumBodyHint')}
              onValueChange={(value) => {
                change({ body: value });
              }}
              {...(tried && missing.body ? { error: text('addendumBodyMissing') } : {})}
            />
          </div>
          <DialogActions>
            <Button variant="secondary" disabled={busy} onClick={close}>
              {text('cancel')}
            </Button>
            <Button
              variant="primary"
              startIcon="check"
              loading={busy}
              disabled={!online}
              onClick={() => save()}
            >
              {text('addendumSave')}
            </Button>
          </DialogActions>
        </DialogContent>
      </Dialog>
      {(asking || leaving) && (
        <AlertDialog
          open
          onOpenChange={(open) => {
            if (open) return;
            setAsking(false);
            if (leaving) blocker.reset();
          }}
        >
          <AlertDialogContent
            tone="danger"
            title={text('addendumLeaveTitle')}
            description={text('addendumLeaveText')}
          >
            <AlertDialogCancel>{text('addendumLeaveStay')}</AlertDialogCancel>
            <AlertDialogAction variant="danger" onAction={leaving ? blocker.proceed : onClose}>
              {text('addendumLeaveGo')}
            </AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  );
}
