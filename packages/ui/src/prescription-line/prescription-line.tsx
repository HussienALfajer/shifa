// PrescriptionLine and its list (slice A-08-06), as the owner approved the sheet on 2026-12-23
// ("Shifa Screens · Clinic web", page "Proposals", A08SheetComponents): one drug of a prescription as
// it will be printed. Its place, its name (Latin, left to right, on its own), the instruction as a
// sentence, the quantity and the note, what was not checked, and the tools of who may edit. A match
// with a recorded allergy opens a box under the line that asks for a decision: remove the drug, or
// go on with a written reason. Going on is never the first button, and never possible without a
// reason. The editor of the line, when open, is the caller's (`children`).
import { type ReactNode, useState } from 'react';
import { Badge, type BadgeTone } from '../badge/badge.tsx';
import { Button } from '../button/button.tsx';
import { IconButton } from '../icon-button/icon-button.tsx';
import { Icon } from '../icons/icon.tsx';
import { Input } from '../input/input.tsx';
import { cn } from '../lib/cn.ts';
import { useDirection } from '../providers/direction-provider.tsx';
import { ToggleChip } from '../toggle-chip/toggle-chip.tsx';
import { WORDS } from './words.ts';

export interface PrescriptionLineBadge {
  label: string;
  tone: BadgeTone;
}

export interface PrescriptionLineAlert {
  /** match: the allergy itself, red; related: a group that may cross with it, amber. */
  kind: 'match' | 'related';
  /** «حساسية مسجّلة: بنسلين (شديدة)». */
  title: string;
  /** Why it is said, and the reaction recorded. */
  text: string;
}

export interface PrescriptionLineProps {
  /** Its place, from 1: the order printed. */
  index: number;
  /** As printed. A Latin name is set left to right by itself. */
  name: string;
  /** «500 mg». */
  strength?: string | undefined;
  /** «مضغوطات». */
  form?: string | undefined;
  /** The instruction as a sentence, as it will be printed. */
  instruction: string;
  /** What it lacks before it can be issued («ينقص: المدة»); in place of the instruction. */
  missing?: string | undefined;
  /** A number of pieces. */
  quantity?: number | undefined;
  /** Printed under the line. */
  note?: string | undefined;
  /** What was not checked, a duplicate, where it was copied from. */
  badges?: readonly PrescriptionLineBadge[] | undefined;
  /** An allergy that asks for a decision. */
  alert?: PrescriptionLineAlert | undefined;
  /** The decision to go on, when it was made. */
  acknowledged?: { reason: string /** «د. … 10:49». */; by?: string | undefined } | undefined;
  /** Ready reasons, one press each. */
  reasons?: readonly string[] | undefined;
  reasonMaxLength?: number | undefined;
  /** Issued, or another doctor's: no tools and no decision. */
  readOnly?: boolean | undefined;
  /** Its editor is open (`children`). */
  editing?: boolean | undefined;
  /** Several lines on a wide screen: arrows to move it. */
  move?: { up: boolean; down: boolean } | undefined;
  onMove?: ((by: -1 | 1) => void) | undefined;
  onEdit?: (() => void) | undefined;
  onRemove?: (() => void) | undefined;
  /** The reason, trimmed. A returned Promise keeps the button busy. */
  onAcknowledge?: ((reason: string) => unknown) | undefined;
  /** The line's editor, under it. */
  children?: ReactNode;
  className?: string | undefined;
}

const RTL_LETTER = /[\u0590-\u08FF]/;
/** A Latin name reads left to right inside an Arabic line, its strength beside it. */
const directionOf = (text: string) => (RTL_LETTER.test(text) ? 'rtl' : 'ltr');

const BOX = {
  match: 'border-alert-critical-border bg-alert-critical-bg',
  related: 'border-alert-warning-border bg-alert-warning-bg',
} as const;
const TITLE = { match: 'text-alert-critical-fg', related: 'text-alert-warning-fg' } as const;

/** The lines, in the order printed. */
export function PrescriptionLineList({
  'aria-label': label,
  children,
  className,
}: {
  'aria-label'?: string | undefined;
  children: ReactNode;
  className?: string | undefined;
}) {
  const words = WORDS[useDirection()];
  return (
    <ol
      aria-label={label ?? words.list}
      className={cn(
        'm-0 flex list-none flex-col divide-y divide-border-default rounded-control border border-border-default bg-bg-surface p-0',
        className,
      )}
    >
      {children}
    </ol>
  );
}

function Decision({
  name,
  alert,
  reasons,
  reasonMaxLength,
  initial,
  onAcknowledge,
  onRemove,
  onKeep,
}: {
  name: string;
  alert: PrescriptionLineAlert;
  reasons: readonly string[];
  reasonMaxLength: number;
  initial: string;
  onAcknowledge: ((reason: string) => unknown) | undefined;
  onRemove: (() => void) | undefined;
  onKeep: (() => void) | undefined;
}) {
  const words = WORDS[useDirection()];
  const [reason, setReason] = useState(initial);
  const said = reason.trim();
  return (
    <>
      <div
        role="group"
        aria-label={words.reasons}
        className="flex flex-wrap items-center gap-2 text-caption leading-heading"
      >
        <span>{words.choose}</span>
        {reasons.map((ready) => (
          <ToggleChip
            key={ready}
            pressed={said === ready}
            onClick={() => {
              setReason(said === ready ? '' : ready);
            }}
          >
            {ready}
          </ToggleChip>
        ))}
      </div>
      <Input
        label={words.reason}
        hint={words.reasonHint(reasonMaxLength)}
        value={reason}
        maxLength={reasonMaxLength}
        dir="auto"
        onValueChange={setReason}
      />
      <div className="flex flex-wrap gap-2">
        {onRemove !== undefined && (
          <Button
            variant="primary"
            startIcon="trash"
            aria-label={`${words.removeDrug}: ${name}`}
            onClick={() => {
              onRemove();
            }}
          >
            {words.removeDrug}
          </Button>
        )}
        <Button
          disabled={said === '' || onAcknowledge === undefined}
          aria-label={`${words.goOn}: ${alert.title}`}
          onClick={() => onAcknowledge?.(said)}
        >
          {words.goOn}
        </Button>
        {onKeep !== undefined && (
          <Button variant="ghost" onClick={onKeep}>
            {words.keep}
          </Button>
        )}
      </div>
    </>
  );
}

function AlertBox({
  name,
  alert,
  acknowledged,
  reasons,
  reasonMaxLength,
  readOnly,
  onAcknowledge,
  onRemove,
}: {
  name: string;
  alert: PrescriptionLineAlert;
  acknowledged: PrescriptionLineProps['acknowledged'];
  reasons: readonly string[];
  reasonMaxLength: number;
  readOnly: boolean;
  onAcknowledge: ((reason: string) => unknown) | undefined;
  onRemove: (() => void) | undefined;
}) {
  const words = WORDS[useDirection()];
  // «غيّر القرار»: the box asks again, with the reason that stands; the decision holds until then.
  const [reopened, setReopened] = useState(false);
  const asks = acknowledged === undefined || reopened;
  return (
    <div
      data-alert={alert.kind}
      data-acknowledged={acknowledged !== undefined}
      {...(acknowledged === undefined ? { role: 'alert' } : {})}
      className={cn(
        'flex flex-col gap-3 rounded-control border px-4 py-3 text-data leading-body',
        BOX[alert.kind],
      )}
    >
      <span className={cn('flex items-start gap-2 font-semibold', TITLE[alert.kind])}>
        <Icon name={asks ? 'warning' : 'check'} className="mt-0.5 shrink-0" />
        <span className="min-w-0">{asks ? alert.title : words.acknowledged(alert.title)}</span>
      </span>
      {asks && <p className="m-0">{alert.text}</p>}
      {!asks && (
        <p className="m-0 break-words">
          {words.because} <bdi>{acknowledged.reason}</bdi>
          {acknowledged.by !== undefined && (
            <>
              {' · '}
              <bdi>{acknowledged.by}</bdi>
            </>
          )}
          {` · ${words.notPrinted}`}
        </p>
      )}
      {asks && !readOnly && (
        <Decision
          // Another warning is another question: a reason typed for the last one does not answer it.
          key={`${alert.title}\n${alert.text}`}
          name={name}
          alert={alert}
          reasons={reasons}
          reasonMaxLength={reasonMaxLength}
          initial={acknowledged?.reason ?? ''}
          onRemove={onRemove}
          onAcknowledge={
            onAcknowledge === undefined
              ? undefined
              : async (reason) => {
                  await onAcknowledge(reason);
                  setReopened(false);
                }
          }
          onKeep={
            acknowledged === undefined
              ? undefined
              : () => {
                  setReopened(false);
                }
          }
        />
      )}
      {!asks && !readOnly && onAcknowledge !== undefined && (
        <div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setReopened(true);
            }}
          >
            {words.reconsider}
          </Button>
        </div>
      )}
    </div>
  );
}

export function PrescriptionLine({
  index,
  name,
  strength,
  form,
  instruction,
  missing,
  quantity,
  note,
  badges = [],
  alert,
  acknowledged,
  reasons = [],
  reasonMaxLength = 200,
  readOnly = false,
  editing = false,
  move,
  onMove,
  onEdit,
  onRemove,
  onAcknowledge,
  children,
  className,
}: PrescriptionLineProps) {
  const words = WORDS[useDirection()];
  const tools = !readOnly && (onEdit ?? onRemove) !== undefined;
  return (
    <li
      data-line={index}
      data-editing={editing}
      className={cn(
        '@container flex min-w-0 flex-col gap-3 p-4 font-ui text-text-default first:rounded-t-control last:rounded-b-control',
        editing && 'bg-selection-subtle',
        className,
      )}
    >
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2 @lg:flex-nowrap">
        <span
          aria-hidden="true"
          className="grid size-7 shrink-0 place-items-center rounded-pill bg-bg-surface-raised text-data font-semibold tabular-nums"
        >
          {index}
        </span>
        <div className="flex min-w-0 flex-1 basis-0 flex-col gap-1">
          <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <bdi
              dir={directionOf(name)}
              className="min-w-0 text-body leading-heading font-semibold break-words"
            >
              {name}
            </bdi>
            {strength !== undefined && strength !== '' && (
              <bdi dir={directionOf(strength)} className="text-data tabular-nums">
                {strength}
              </bdi>
            )}
            {form !== undefined && <span className="text-data text-text-muted">{form}</span>}
          </span>
          {missing === undefined ? (
            instruction !== '' && (
              <p className="m-0 text-body leading-body break-words">
                <bdi>{instruction}</bdi>
              </p>
            )
          ) : (
            <p className="m-0 text-body leading-body text-status-danger-fg">{missing}</p>
          )}
          {(quantity !== undefined || (note ?? '') !== '' || badges.length > 0) && (
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption leading-heading text-text-muted">
              {quantity !== undefined && (
                <span className="tabular-nums">
                  {words.quantity} {quantity}
                </span>
              )}
              {(note ?? '') !== '' && (
                <span className="min-w-0 break-words">
                  {words.note} <bdi>{note}</bdi>
                </span>
              )}
              {badges.map((badge) => (
                <Badge key={badge.label} tone={badge.tone}>
                  {badge.label}
                </Badge>
              ))}
            </span>
          )}
        </div>
        {tools && (
          <span className="flex shrink-0 basis-full items-center justify-end gap-2 @lg:basis-auto">
            {move !== undefined && onMove !== undefined && (
              <>
                <IconButton
                  icon="caret-up"
                  variant="ghost"
                  label={words.up(name)}
                  disabled={!move.up}
                  onClick={() => {
                    onMove(-1);
                  }}
                />
                <IconButton
                  icon="caret-down"
                  variant="ghost"
                  label={words.down(name)}
                  disabled={!move.down}
                  onClick={() => {
                    onMove(1);
                  }}
                />
              </>
            )}
            {onEdit !== undefined && (
              <IconButton
                icon="pencil"
                variant="ghost"
                label={words.edit(name)}
                aria-expanded={editing}
                onClick={() => {
                  onEdit();
                }}
              />
            )}
            {onRemove !== undefined && (
              <IconButton
                icon="trash"
                variant="ghost"
                label={words.remove(name)}
                onClick={() => {
                  onRemove();
                }}
              />
            )}
          </span>
        )}
      </div>
      {alert !== undefined && (
        <AlertBox
          name={name}
          alert={alert}
          acknowledged={acknowledged}
          reasons={reasons}
          reasonMaxLength={reasonMaxLength}
          readOnly={readOnly}
          onAcknowledge={onAcknowledge}
          onRemove={onRemove}
        />
      )}
      {editing && children}
    </li>
  );
}
