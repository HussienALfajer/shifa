// ImageUploadField (slice A-08-08), as the owner approved the sheet on 2026-12-23 ("Shifa Screens ·
// Clinic web", page "Proposals", A08SheetComponents; its places are A08Branding and A08MyPrint): one
// picture that a paper carries, a logo, a signature or a stamp. The picture as it will be printed, on
// paper, with its name, how to take it, why one was refused, and the buttons to choose, change and
// remove it. The caller checks, sends and keeps the file; this field only says how it stands.
import { useId, useRef } from 'react';
import { Button } from '../button/button.tsx';
import { Icon } from '../icons/icon.tsx';
import { cn } from '../lib/cn.ts';
import { type Direction, useDirection } from '../providers/direction-provider.tsx';
import { SkeletonText } from '../skeleton/skeleton.tsx';

export type ImageUploadState = 'empty' | 'uploading' | 'set' | 'faint' | 'refused' | 'disabled';

export interface ImageUploadFieldProps {
  /** What the picture is: «صورة التوقيع». */
  label: string;
  /** Under the name: the formats and the limit, or how to photograph it. */
  hint?: string | undefined;
  /** The picture's address: an object URL or a `data:` URL. */
  value?: string | undefined;
  /**
   * faint: a picture that may not show on paper; the caller says so beside the field. refused: `error`
   * says why. disabled: read only or offline, the picture still seen.
   */
  state: ImageUploadState;
  /** 0 to 100, while uploading. */
  progress?: number | undefined;
  /** Why it was refused and what to do. */
  error?: string | undefined;
  /** The browser's own filter of files. */
  accept?: string | undefined;
  /** The buttons' words, when «بدّلها» does not agree with the label («بدّله» for «الشعار»). */
  words?: Partial<Record<'pick' | 'replace' | 'remove', string>> | undefined;
  onPick: (file: File) => void;
  onRemove: () => void;
  className?: string | undefined;
}

interface Words {
  pick: string;
  replace: string;
  remove: string;
  none: string;
  uploading: string;
  percent: (percent: number) => string;
}

const WORDS: Record<Direction, Words> = {
  rtl: {
    pick: 'اختر صورة',
    replace: 'بدّلها',
    remove: 'أزلها',
    none: 'لا صورة',
    uploading: 'يُرفع…',
    percent: (percent) => `${String(percent)}%`,
  },
  ltr: {
    pick: 'Choose a picture',
    replace: 'Change',
    remove: 'Remove',
    none: 'No picture',
    uploading: 'Uploading…',
    percent: (percent) => `${String(percent)}%`,
  },
};

export function ImageUploadField({
  label,
  hint,
  value,
  state,
  progress = 0,
  error,
  accept = 'image/png,image/jpeg,image/webp',
  words: own,
  onPick,
  onRemove,
  className,
}: ImageUploadFieldProps) {
  const words = { ...WORDS[useDirection()], ...own };
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const uploading = state === 'uploading';
  const refused = state === 'refused';
  const locked = state === 'disabled';
  const picture = uploading ? undefined : value;
  const percent = Math.min(100, Math.max(0, Math.round(progress)));
  return (
    <div
      role="group"
      aria-labelledby={`${id}-label`}
      data-slot="image-upload-field"
      data-state={state}
      className={cn(
        '@container rounded-control border border-border-default bg-bg-surface p-4 font-ui text-text-default',
        refused && 'border-status-danger-fg',
        className,
      )}
    >
      <div className="flex flex-col gap-4 @sm:flex-row @sm:items-center">
        <span
          data-slot="image-box"
          className={cn(
            'flex h-(--shifa-width-24) w-full shrink-0 items-center justify-center overflow-hidden rounded-input p-2 @sm:w-(--shifa-width-37-5)',
            // Ink on white in both themes: a black signature is seen as on paper.
            picture === undefined ? 'bg-bg-surface-raised' : 'bg-scan-bg',
            uploading && 'bg-bg-surface',
          )}
        >
          {picture !== undefined && (
            <img src={picture} alt={label} className="max-h-full max-w-full object-contain" />
          )}
          {picture === undefined &&
            (uploading ? (
              <SkeletonText lines={1} />
            ) : (
              <span className="text-caption leading-heading text-text-muted">{words.none}</span>
            ))}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <span id={`${id}-label`} className="text-body leading-heading font-semibold">
            {label}
          </span>
          {hint !== undefined && (
            <span id={`${id}-hint`} className="text-caption leading-body text-text-muted">
              {hint}
            </span>
          )}
          {refused && error !== undefined && (
            <span
              role="alert"
              id={`${id}-error`}
              className="flex items-start gap-1 text-data leading-body text-status-danger-fg"
            >
              <Icon name="warning" className="mt-0.5" />
              <span>{error}</span>
            </span>
          )}
          {uploading && (
            <span className="flex gap-1 text-caption leading-body text-text-muted tabular-nums">
              {/* The percent is seen, not said at each step. */}
              <span role="status">{words.uploading}</span>
              <bdi>{words.percent(percent)}</bdi>
            </span>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              startIcon="plus"
              disabled={locked}
              aria-describedby={
                cn(
                  hint !== undefined && `${id}-hint`,
                  refused && error !== undefined && `${id}-error`,
                ) || undefined
              }
              aria-label={`${picture === undefined ? words.pick : words.replace}: ${label}`}
              onClick={() => {
                input.current?.click();
              }}
            >
              {picture === undefined ? words.pick : words.replace}
            </Button>
            {picture !== undefined && (
              <Button
                variant="ghost"
                startIcon="trash"
                disabled={locked}
                aria-label={`${words.remove}: ${label}`}
                onClick={onRemove}
              >
                {words.remove}
              </Button>
            )}
          </div>
        </div>
      </div>
      <input
        ref={input}
        type="file"
        hidden
        tabIndex={-1}
        aria-label={label}
        accept={accept}
        disabled={locked}
        onChange={(event) => {
          const [file] = event.target.files ?? [];
          // The same file can be chosen again after it was removed or refused.
          event.target.value = '';
          if (file !== undefined) onPick(file);
        }}
      />
    </div>
  );
}
