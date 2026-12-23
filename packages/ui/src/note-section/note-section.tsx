// NoteSection (slice A-07-10), as the owner approved the sheet on 2026-12-16 ("Shifa Screens ·
// Clinic web", page "Proposals", A07SheetUpload; its place is A07Visit): one section of a visit's
// note. A heading that names the text, «نفس الزيارة السابقة» at its end, a strip that says where a
// copied text came from until it is reviewed, the text, then the phrase chips: the doctor's own
// first («عباراتي», with their icon and word), then Shifa's. Signed notes show the text only.
// The caller holds the text and inserts a phrase; the chips are UI SDK's Toolbar (one Tab stop).
import { Toolbar, ToolbarButton } from '@ui-sdk/react/toolbar';
import { type ReactNode, type Ref, useId, useRef } from 'react';
import { Button } from '../button/button.tsx';
import { Icon } from '../icons/icon.tsx';
import { cn } from '../lib/cn.ts';
import { type Direction, useDirection } from '../providers/direction-provider.tsx';
import { Textarea } from '../textarea/textarea.tsx';

export interface NotePhrase {
  id: string;
  /** The short name on the chip. */
  label: string;
  /** The doctor's own phrase; the others are Shifa's. */
  mine?: boolean | undefined;
  /** Reachable by keyboard and never pressed. */
  disabled?: boolean | undefined;
}

export interface NoteSectionProps {
  /** The section («الشكوى الرئيسية»); it names the text. */
  title: string;
  /** The heading's level inside the page (3). */
  headingLevel?: 2 | 3 | 4 | undefined;
  /** Needed to sign the visit. */
  required?: boolean | undefined;
  value: string;
  onValueChange?: ((value: string) => void) | undefined;
  /** «نفس الزيارة السابقة»; the button is left out when there is no earlier text. */
  onCopyPrevious?: (() => void) | undefined;
  /** The button stays in its place and does nothing: offline, or a copy on its way. */
  copyDisabled?: boolean | undefined;
  /** Where a copied text came from; the caller drops it once the text is edited. */
  copied?: { text: string; onUndo?: (() => void) | undefined } | undefined;
  phrases?: readonly NotePhrase[] | undefined;
  /** A pressed chip, with the selection of the text to insert it at. */
  onPhrase?: ((id: string, selection: { start: number; end: number }) => void) | undefined;
  placeholder?: string | undefined;
  hint?: ReactNode | undefined;
  error?: ReactNode | undefined;
  maxLength?: number | undefined;
  /** Being saved elsewhere, or no right to write: the text stays, and takes no change. */
  disabled?: boolean | undefined;
  /** A signed note: the text alone. */
  readOnly?: boolean | undefined;
  /** Shown when a signed section is empty («لم يُكتب»). */
  emptyText?: string | undefined;
  /** The text control, to place the caret after a phrase is inserted. */
  textareaRef?: Ref<HTMLTextAreaElement> | undefined;
  className?: string | undefined;
}

const WORDS: Record<
  Direction,
  {
    required: string;
    copy: string;
    undo: string;
    mine: string;
    shared: string;
    phrases: (title: string) => string;
    empty: string;
  }
> = {
  rtl: {
    required: '(لازم للتوقيع)',
    copy: 'نفس الزيارة السابقة',
    undo: 'تراجع عن النسخ',
    mine: 'عباراتي:',
    shared: 'عبارات شفاء:',
    phrases: (title) => `عبارات جاهزة: ${title}`,
    empty: 'لم يُكتب شيء',
  },
  ltr: {
    required: '(needed to sign)',
    copy: 'Same as last visit',
    undo: 'Undo the copy',
    mine: 'My phrases:',
    shared: 'Shifa’s phrases:',
    phrases: (title) => `Phrases: ${title}`,
    empty: 'Nothing written',
  },
};

const CHIP = cn(
  'inline-flex min-h-(--shifa-size-control-sm) max-w-full cursor-pointer items-center rounded-pill border px-3',
  'font-ui text-200 leading-heading text-text-default',
  'focus-visible:shadow-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus',
  'data-disabled:cursor-not-allowed data-disabled:border-border-default data-disabled:bg-bg-surface-raised data-disabled:text-text-disabled',
);
const MINE = cn('border-brand-accent bg-brand-accent-soft hover:border-border-strong');
const SHARED = cn('border-border-strong bg-bg-surface hover:bg-selection-subtle');

function PhraseGroup({
  name,
  mine,
  phrases,
  onPress,
}: {
  name: string;
  mine: boolean;
  phrases: readonly NotePhrase[];
  onPress: (id: string) => void;
}) {
  const nameId = useId();
  if (phrases.length === 0) return null;
  return (
    <div
      role="group"
      aria-labelledby={nameId}
      className="flex max-w-full min-w-0 flex-wrap items-center gap-2"
    >
      <span
        id={nameId}
        className="inline-flex items-center gap-1 text-caption leading-heading text-text-muted"
      >
        {mine && <Icon name="user" />}
        {name}
      </span>
      {phrases.map((phrase) => (
        <ToolbarButton
          key={phrase.id}
          {...(phrase.disabled === true ? { disabled: true } : {})}
          onClick={() => {
            onPress(phrase.id);
          }}
          className={cn(CHIP, mine ? MINE : SHARED)}
        >
          <span className="min-w-0 truncate">{phrase.label}</span>
        </ToolbarButton>
      ))}
    </div>
  );
}

export function NoteSection({
  title,
  headingLevel = 3,
  required = false,
  value,
  onValueChange,
  onCopyPrevious,
  copyDisabled = false,
  copied,
  phrases = [],
  onPhrase,
  placeholder,
  hint,
  error,
  maxLength,
  disabled = false,
  readOnly = false,
  emptyText,
  textareaRef,
  className,
}: NoteSectionProps) {
  const words = WORDS[useDirection()];
  const titleId = useId();
  const copiedId = useId();
  const text = useRef<HTMLTextAreaElement | null>(null);
  const visited = useRef(false);
  const Heading = `h${String(headingLevel)}` as 'h2' | 'h3' | 'h4';
  const setText = (node: HTMLTextAreaElement | null) => {
    text.current = node;
    if (typeof textareaRef === 'function') textareaRef(node);
    else if (textareaRef) textareaRef.current = node;
  };
  const press = (id: string) => {
    // The text keeps its selection while a chip has the focus. Before anyone was in the text its
    // caret says 0, so a phrase goes after what is written.
    const node = visited.current ? text.current : null;
    const start = node?.selectionStart ?? value.length;
    onPhrase?.(id, { start, end: node?.selectionEnd ?? start });
  };
  const heading = (
    <Heading id={titleId} className="m-0 text-data font-semibold leading-heading">
      {title}
      {required && !readOnly && (
        <>
          <span aria-hidden="true" className="ms-0.5 text-status-danger-fg">
            *
          </span>
          <span className="sr-only"> {words.required}</span>
        </>
      )}
    </Heading>
  );
  const box = cn(
    'flex flex-col gap-2 border-t border-border-default py-4 font-ui text-text-default first:border-t-0',
    className,
  );
  if (readOnly)
    return (
      <div role="group" aria-labelledby={titleId} className={box}>
        {heading}
        {value.trim() === '' ? (
          <p className="m-0 text-body leading-body text-text-muted">{emptyText ?? words.empty}</p>
        ) : (
          <p dir="auto" className="m-0 text-body leading-body break-words whitespace-pre-wrap">
            {value}
          </p>
        )}
      </div>
    );
  const chips = onPhrase === undefined ? [] : phrases;
  return (
    // A group, not a landmark: six of them on one visit would crowd a reader's landmark list.
    <div role="group" aria-labelledby={titleId} className={box}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        {heading}
        {onCopyPrevious !== undefined && (
          <Button
            variant="ghost"
            size="sm"
            startIcon="copy"
            disabled={disabled || copyDisabled}
            onClick={() => {
              onCopyPrevious();
            }}
          >
            {words.copy}
          </Button>
        )}
      </div>
      {copied !== undefined && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-control border border-dashed border-status-info-border bg-status-info-bg px-3 py-1 text-caption leading-body text-status-info-fg">
          <span id={copiedId}>{copied.text}</span>
          {copied.onUndo !== undefined && (
            <Button variant="ghost" size="sm" disabled={disabled} onClick={copied.onUndo}>
              {words.undo}
            </Button>
          )}
        </div>
      )}
      <span role="status" className="sr-only">
        {copied?.text}
      </span>
      <Textarea
        ref={setText}
        aria-labelledby={titleId}
        value={value}
        dir="auto"
        hint={hint}
        error={error}
        disabled={disabled}
        onFocus={() => {
          visited.current = true;
        }}
        {...(copied === undefined ? {} : { 'aria-describedby': copiedId })}
        {...(placeholder === undefined ? {} : { placeholder })}
        {...(maxLength === undefined ? {} : { maxLength })}
        {...(onValueChange === undefined ? {} : { onValueChange })}
      />
      {chips.length > 0 && (
        <Toolbar
          aria-label={words.phrases(title)}
          loop={false}
          disabled={disabled}
          className="flex flex-wrap items-center gap-x-4 gap-y-2"
        >
          <PhraseGroup
            name={words.mine}
            mine
            phrases={chips.filter((phrase) => phrase.mine === true)}
            onPress={press}
          />
          <PhraseGroup
            name={words.shared}
            mine={false}
            phrases={chips.filter((phrase) => phrase.mine !== true)}
            onPress={press}
          />
        </Toolbar>
      )}
    </div>
  );
}
