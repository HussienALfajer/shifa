// «التقاط صورة» and «اختيار ملف» (slice A-07-14; drawing `A07Attach`, `A07Extras`): two tiles over the
// browser's own file field; the first opens the camera on a phone or a tablet.
import { Button, Icon, type IconName } from '@shifa/ui';
import { type RefObject, useRef } from 'react';
import { useClinicalText } from '../text.ts';
import { ACCEPT } from './formats.ts';

function Tile({
  icon,
  title,
  text,
  disabled,
  input,
}: {
  icon: IconName;
  title: string;
  text: string;
  disabled: boolean;
  input: RefObject<HTMLInputElement | null>;
}) {
  return (
    <Button
      variant="secondary"
      disabled={disabled}
      className="h-auto min-w-0 flex-1 border-dashed py-4 whitespace-normal"
      onClick={() => {
        input.current?.click();
      }}
    >
      <span className="flex flex-col items-center gap-1">
        <Icon name={icon} size="md" />
        <span>{title}</span>
        <span className="text-caption font-regular text-text-muted">{text}</span>
      </span>
    </Button>
  );
}

export function PickTiles({
  several,
  text: under,
  disabled = false,
  onPick,
}: {
  several: boolean;
  /** Under «اختيار ملف». */
  text: string;
  disabled?: boolean;
  onPick: (files: File[]) => void;
}) {
  const text = useClinicalText();
  const camera = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const field = (which: RefObject<HTMLInputElement | null>, name: string, photo: boolean) => (
    <input
      ref={which}
      type="file"
      hidden
      tabIndex={-1}
      aria-label={name}
      accept={photo ? 'image/*' : ACCEPT}
      {...(photo ? { capture: 'environment' as const } : {})}
      multiple={several && !photo}
      onChange={(event) => {
        const files = [...(event.target.files ?? [])];
        // The same file can be chosen again after it was removed.
        event.target.value = '';
        if (files.length > 0) onPick(files);
      }}
    />
  );
  return (
    <div className="flex gap-3">
      <Tile
        icon="file-text"
        title={text('attachCamera')}
        text={text('attachCameraText')}
        disabled={disabled}
        input={camera}
      />
      <Tile
        icon="plus"
        title={text('attachPick')}
        text={under}
        disabled={disabled}
        input={picker}
      />
      {field(camera, text('attachCamera'), true)}
      {field(picker, text('attachPick'), false)}
    </div>
  );
}
