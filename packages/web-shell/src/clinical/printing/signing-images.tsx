// «التوقيع والختم» of «طباعتي» (slice A-08-08; `A08MyPrint`; spec A-08 criteria 30, 31; gap 14;
// improvement 16): the two pictures, how each came out cleaned right after it was sent, and what a
// new document starts with. Removing a saved one acts at once, so it is asked first.
import type { PrintingKey } from '@shifa/i18n';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Button,
  Callout,
  ImageUploadField,
  SegmentedControl,
} from '@shifa/ui';
import { useState } from 'react';
import { Panel } from '../panel.tsx';
import type { ImageKind, PrintProfile } from './data.ts';
import type { NewImage } from './my-print-draft.ts';
import { usePrintingText } from './text.ts';
import { MAX_MB, type usePrintImage } from './use-print-image.ts';

const WORDS = {
  signature: {
    label: 'signature',
    faint: 'faintTitle',
    ask: 'removeSignatureTitle',
    askText: 'removeSignatureText',
    remove: 'removeSignature',
  },
  stamp: {
    label: 'stamp',
    faint: 'faintStampTitle',
    ask: 'removeStampTitle',
    askText: 'removeStampText',
    remove: 'removeStamp',
  },
} as const satisfies Record<ImageKind, Record<string, PrintingKey>>;

export interface ImageProps {
  kind: ImageKind;
  /** The picture as it is printed now, saved or just sent. */
  url: string | undefined;
  /** Just sent, not saved yet. */
  sent: NewImage | undefined;
  has: boolean;
  locked: boolean;
  sending: ReturnType<typeof usePrintImage>;
  /** Another choice for the one just sent, or none of it. */
  onSent: (image: NewImage | undefined) => void;
  /** Takes the saved one away; rejects when it is still there. */
  onRemove: () => Promise<void>;
}

export function SigningImageField({
  kind,
  url,
  sent,
  has,
  locked,
  sending: { upload, pick, clear },
  onSent,
  onRemove,
}: ImageProps) {
  const text = usePrintingText();
  const words = WORDS[kind];
  const [asking, setAsking] = useState(false);
  const faint = sent?.previews.contrast === 'faint';
  const label = text(words.label);
  return (
    <div className="flex flex-col gap-3">
      <ImageUploadField
        label={label}
        hint={kind === 'signature' ? text('signatureHint') : text('imageHint', { max: MAX_MB })}
        value={url}
        state={
          locked
            ? 'disabled'
            : upload.kind === 'sending'
              ? 'uploading'
              : upload.kind === 'refused'
                ? 'refused'
                : !has
                  ? 'empty'
                  : faint
                    ? 'faint'
                    : 'set'
        }
        progress={upload.kind === 'sending' ? upload.percent : undefined}
        error={upload.kind === 'refused' ? text(upload.why.key, upload.why.values) : undefined}
        onPick={pick}
        onRemove={() => {
          clear();
          // One not saved is only taken off the page.
          if (sent !== undefined) onSent(undefined);
          else setAsking(true);
        }}
      />
      {sent !== undefined && (
        <>
          <Callout tone="info" title={text(sent.clean ? 'cleanedTitle' : 'rawTitle')}>
            {text(sent.clean ? 'cleanedText' : 'rawText')}
          </Callout>
          <div>
            <Button
              variant="ghost"
              size="sm"
              startIcon="eye"
              disabled={locked}
              aria-label={`${text(sent.clean ? 'useRaw' : 'useClean')}: ${label}`}
              onClick={() => {
                onSent({ ...sent, clean: !sent.clean });
              }}
            >
              {text(sent.clean ? 'useRaw' : 'useClean')}
            </Button>
          </div>
        </>
      )}
      {faint && (
        <Callout tone="warning" title={text(words.faint)}>
          {text('faintText')}
        </Callout>
      )}
      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent tone="danger" title={text(words.ask)} description={text(words.askText)}>
          <AlertDialogCancel>{text('back')}</AlertDialogCancel>
          <AlertDialogAction
            errorText={text('removeFailed')}
            onAction={async () => {
              await onRemove();
              setAsking(false);
            }}
          >
            {text(words.remove)}
          </AlertDialogAction>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export function SigningPanel({
  images,
  signing,
  hasSignature,
  locked,
  onSigning,
}: {
  images: readonly ImageProps[];
  signing: PrintProfile['defaultSigning'];
  hasSignature: boolean;
  locked: boolean;
  onSigning: (signing: PrintProfile['defaultSigning']) => void;
}) {
  const text = usePrintingText();
  return (
    <Panel title={text('imagesTitle')} caption={text('imagesText')}>
      <div className="flex flex-col gap-4">
        {images.map((image) => (
          <SigningImageField key={image.kind} {...image} />
        ))}
        <div className="flex flex-col gap-2 border-t border-border-default pt-4">
          <span aria-hidden="true" className="text-body leading-heading font-semibold">
            {text('signingDefault')}
          </span>
          <SegmentedControl
            aria-label={text('signingDefault')}
            value={signing}
            disabled={locked}
            items={[
              { value: 'hand', label: text('signHand') },
              { value: 'image', label: text('signImage'), disabled: !hasSignature },
            ]}
            onValueChange={(value) => {
              onSigning(value === 'image' ? 'image' : 'hand');
            }}
          />
          <span className="text-caption leading-body text-text-muted">
            {text(hasSignature ? 'signCanChange' : 'signNeedsImage')}
          </span>
        </div>
      </div>
    </Panel>
  );
}
