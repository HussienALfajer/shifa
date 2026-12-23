// «الملفات» of a chart (slice A-07-14; drawing `A07Gallery`, approved 2026-12-16; spec A-07 criteria 24,
// 25, 53–55; gaps 23, 24; improvements 19, 20): every attachment, newest first, by type; the owner
// may see the hidden ones. A member who reads no clinical content sees what they attached, by name.
// The list hears the chart's own channel while it is open.
import {
  AttachmentThumb,
  Button,
  Callout,
  EmptyState,
  SegmentedControl,
  Select,
  SkeletonGroup,
} from '@shifa/ui';
import { useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { holds } from '../../patients/data.ts';
import { RealtimeProvider, useShellRealtimeToken } from '../../realtime/index.ts';
import { Panel } from '../panel.tsx';
import { FILE_WORD, useClinicalText } from '../text.ts';
import { AttachDialog } from './attach-dialog.tsx';
import type { Attachment } from './data.ts';
import type { AttachmentType } from './queue-store.ts';
import { GalleryThumb } from './thumb.tsx';
import { useUploads } from './uploads.tsx';
import { useGallery } from './use-gallery.ts';
import { FileViewer } from './viewer.tsx';

export interface FilesPanelProps {
  patientId: string;
  /** The patient's, for «إرفاق ملف». */
  name: string;
  zone?: string | undefined;
  /** One of the files was changed, hidden or restored here. */
  onChanged?: (() => void) | undefined;
}

const ALL = 'all';
const TYPES = Object.keys(FILE_WORD) as AttachmentType[];
const GRID =
  'm-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5';

function Loading() {
  const text = useClinicalText();
  return (
    <SkeletonGroup label={text('galleryLoading')}>
      <div className={GRID}>
        {['1', '2', '3', '4', '5'].map((n) => (
          <AttachmentThumb key={n} kind="image" type="" date="" loading />
        ))}
      </div>
    </SkeletonGroup>
  );
}

function Gallery({ patientId, name, zone, onChanged: told }: FilesPanelProps) {
  const text = useClinicalText();
  const online = useOnline();
  const session = useSignedIn();
  const tenantId = session?.tenantId ?? '';
  const reads = holds(session, 'clinical.notes.view');
  const [withHidden, setWithHidden] = useState(false);
  const [type, setType] = useState<string>(ALL);
  const [openId, setOpenId] = useState<string | null>(null);
  const [attaching, setAttaching] = useState(false);
  const waiting = useUploads().view.files.filter(
    (f) => f.file.patientId === patientId && f.state !== 'done',
  ).length;
  const { list, changed, reread } = useGallery(tenantId, patientId, withHidden);

  const data = list.data;
  const attaches = data?.allowed.includes('attach') === true;
  const hiddenCount = data?.hiddenCount ?? null;
  const items = (data?.items ?? []).filter((f) => withHidden || f.hidden === null);
  const shown = type === ALL ? items : items.filter((f) => f.type === type);
  const open = items.find((f) => f.id === openId);

  const onChanged = (next: Attachment) => {
    changed(next);
    told?.();
  };
  // One dialog for both places of the button: the first file attached empties neither.
  const attach = (variant: 'primary' | 'secondary') => (
    <Button
      variant={variant}
      size="sm"
      startIcon="plus"
      onClick={() => {
        setAttaching(true);
      }}
    >
      {text('attachButton')}
    </Button>
  );

  return (
    <Panel
      data-testid="files-panel"
      title={data ? text('galleryTitle', { count: items.length }) : text('attachFiles')}
      caption={text(reads ? 'galleryText' : 'galleryOwnText')}
      action={attaches && items.length > 0 && attach('secondary')}
    >
      {!online && (
        <Callout tone="warning" icon="wifi-slash" title={text('uploadOffline')}>
          {text('galleryOffline')}
        </Callout>
      )}
      {waiting > 0 && (
        <Callout tone="info" data-testid="files-waiting">
          {text('galleryWaiting', { count: waiting })}
        </Callout>
      )}
      {data && (items.length > 0 || (hiddenCount ?? 0) > 0) && (
        <div className="flex flex-wrap items-end gap-3">
          <Select
            label={text('attachType')}
            className="w-(--shifa-width-60)"
            items={[
              { value: ALL, label: text('galleryAll') },
              ...TYPES.map((t) => ({ value: t, label: text(FILE_WORD[t]) })),
            ]}
            value={type}
            onValueChange={(value) => {
              setType(value ?? ALL);
            }}
          />
          {data.allowed.includes('view_hidden') && (
            <SegmentedControl
              aria-label={text('galleryShow')}
              items={[
                { value: 'visible', label: text('galleryVisible') },
                { value: ALL, label: text('galleryWithHidden', { count: hiddenCount ?? 0 }) },
              ]}
              value={withHidden ? ALL : 'visible'}
              onValueChange={(value) => {
                setWithHidden(value === ALL);
              }}
            />
          )}
        </div>
      )}
      {list.isError && (
        <EmptyState
          icon="warning"
          title={text('galleryFailed')}
          description={text('galleryFailedText')}
          actions={
            <Button
              variant="secondary"
              onClick={async () => {
                await list.refetch();
              }}
            >
              {text('retry')}
            </Button>
          }
        />
      )}
      {!data && !list.isError && <Loading />}
      {data && !list.isError && items.length === 0 && waiting > 0 && attaches && (
        <span>{attach('secondary')}</span>
      )}
      {data && !list.isError && items.length === 0 && waiting === 0 && (
        <EmptyState
          art="jasmine"
          title={text('galleryEmpty')}
          description={text('galleryEmptyText')}
          {...(attaches ? { actions: attach('primary') } : {})}
        />
      )}
      {items.length > 0 && shown.length === 0 && (
        <EmptyState
          icon="magnifying-glass"
          title={text('galleryNoneOfType')}
          description={text('galleryNoneOfTypeText')}
        />
      )}
      {shown.length > 0 && (
        <ul className={GRID}>
          {shown.map((file) => (
            <GalleryThumb
              key={file.id}
              tenantId={tenantId}
              file={file}
              reads={reads}
              online={online}
              selected={file.id === openId}
              onOpen={() => {
                setOpenId(file.id);
              }}
            />
          ))}
        </ul>
      )}
      {attaching && (
        <AttachDialog
          patientId={patientId}
          name={name}
          zone={zone}
          onClose={() => {
            setAttaching(false);
          }}
        />
      )}
      {open && (
        <FileViewer
          tenantId={tenantId}
          patientId={patientId}
          name={name}
          files={shown.some((f) => f.id === open.id) ? shown : items}
          file={open}
          reads={reads}
          zone={zone}
          onSelect={setOpenId}
          onChanged={onChanged}
          onStale={reread}
          onClose={() => {
            setOpenId(null);
          }}
        />
      )}
    </Panel>
  );
}

export function FilesPanel(props: FilesPanelProps) {
  const session = useSignedIn();
  const fetchToken = useShellRealtimeToken(undefined, props.patientId);
  return (
    <RealtimeProvider fetchToken={fetchToken} off={(session?.branchId ?? null) === null}>
      <Gallery {...props} />
    </RealtimeProvider>
  );
}
