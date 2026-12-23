// A row of «عباراتي» (slice A-07-11; `A07Phrases`): the text with its short name and use, moved up
// or down, changed, or deleted after a question; and a row of the platform's phrases, hidden or
// shown.
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Badge,
  Button,
  IconButton,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '@shifa/ui';
import { useState } from 'react';
import { useIsPhone } from '../../auth/media.ts';
import type { DoctorPhrase, PlatformPhrase } from '../data.ts';
import { dateOn, useClinicalText } from '../text.ts';
import { shortName } from './names.ts';

/** Presses the button again reachable where its row went: a moved row drops the focus. */
const keepFocus = (button: HTMLElement) => {
  setTimeout(() => {
    button.focus();
  }, 0);
};

export function PhraseRow({
  phrase,
  online,
  onUp,
  onDown,
  onEdit,
  onDelete,
}: {
  phrase: DoctorPhrase;
  online: boolean;
  onUp: (() => void) | null;
  onDown: (() => void) | null;
  onEdit: () => void;
  onDelete: () => Promise<void>;
}) {
  const text = useClinicalText();
  const phone = useIsPhone();
  const [asking, setAsking] = useState(false);
  const name = shortName(phrase);
  return (
    <div className="flex flex-wrap items-start gap-3">
      <span className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-col gap-1">
        <span dir="auto" className="text-body leading-body break-words whitespace-pre-wrap">
          {phrase.text}
        </span>
        <span className="flex flex-wrap items-center gap-2 text-caption leading-body text-text-muted">
          {phrase.label !== null && <Badge tone="brand">{phrase.label}</Badge>}
          <span>
            {[
              text('phraseUsed', { count: phrase.useCount }),
              ...(phrase.lastUsedAt === null
                ? []
                : [text('phraseLastUsed', { date: dateOn(phrase.lastUsedAt, DEFAULT_TIME_ZONE) })]),
            ].join(' · ')}
          </span>
        </span>
      </span>
      <span className="flex items-center gap-1">
        <IconButton
          icon="caret-up"
          variant="ghost"
          label={text('phraseUp', { name })}
          disabled={onUp === null}
          onClick={(event) => {
            onUp?.();
            keepFocus(event.currentTarget);
          }}
        />
        <IconButton
          icon="caret-down"
          variant="ghost"
          label={text('phraseDown', { name })}
          disabled={onDown === null}
          onClick={(event) => {
            onDown?.();
            keepFocus(event.currentTarget);
          }}
        />
        <Menu
          presentation={phone ? 'sheet' : 'popover'}
          onAction={(value) => {
            if (value === 'delete') setAsking(true);
            // The same form changes the words and moves the phrase to another section.
            else onEdit();
          }}
        >
          <MenuTrigger icon="dots" variant="ghost" aria-label={text('phraseMenu', { name })} />
          <MenuContent title={name} closeLabel={text('close')}>
            <MenuItem value="edit" icon="pencil" disabled={!online}>
              {text('phraseEdit')}
            </MenuItem>
            <MenuItem value="move" disabled={!online}>
              {text('phraseMove')}
            </MenuItem>
            <MenuSeparator />
            <MenuItem value="delete" icon="trash" danger disabled={!online}>
              {text('phraseDelete')}
            </MenuItem>
          </MenuContent>
        </Menu>
      </span>
      {asking && (
        <AlertDialog
          open
          onOpenChange={(open) => {
            if (!open) setAsking(false);
          }}
        >
          <AlertDialogContent
            tone="danger"
            title={text('phraseDeleteTitle', { name })}
            description={text('phraseDeleteText')}
          >
            <AlertDialogCancel>{text('back')}</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              errorText={text('phraseDeleteFailed')}
              onAction={onDelete}
            >
              {text('phraseDeleteConfirm')}
            </AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}

export function PlatformRow({
  phrase,
  online,
  onHidden,
}: {
  phrase: PlatformPhrase;
  online: boolean;
  onHidden: (hidden: boolean) => Promise<void>;
}) {
  const text = useClinicalText();
  const { hidden } = phrase;
  const name = shortName({ label: null, text: phrase.text });
  return (
    <div className="flex flex-wrap items-start gap-3">
      <span className="flex min-w-0 flex-1 basis-(--shifa-width-60) flex-col gap-1">
        <span
          className={`text-body leading-body break-words ${hidden ? 'text-text-muted' : 'text-text-default'}`}
        >
          {phrase.text}
        </span>
        <span className="text-caption leading-body text-text-muted">
          {text(hidden ? 'platformHidden' : 'platformShown')}
        </span>
      </span>
      <Button
        variant="ghost"
        size="sm"
        startIcon={hidden ? 'eye' : 'eye-slash'}
        disabled={!online}
        aria-label={text(hidden ? 'platformShowOf' : 'platformHideOf', { name })}
        onClick={() => onHidden(!hidden)}
      >
        {text(hidden ? 'platformShow' : 'platformHide')}
      </Button>
    </div>
  );
}
