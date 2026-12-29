// «إرفاق ملف» (slice A-07-14; drawing `A07Attach`, approved 2026-12-16; spec A-07 criteria 22, 23, 52;
// gaps 21, 22; improvements 17, 18): up to ten files share a type, a date and a visit; they are made
// ready here, kept on the device and sent by the queue above the pages, so the dialog may close at
// any time. Opened from the chart, the gallery and an open visit.
import { DEFAULT_TIME_ZONE } from '@shifa/contracts';
import {
  Button,
  Callout,
  DatePicker,
  Dialog,
  DialogActions,
  DialogContent,
  Select,
} from '@shifa/ui';
import { useEffect, useRef, useState } from 'react';
import { useSignedIn } from '../../account/data.ts';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { todayIn } from '../../appointments/time.ts';
import { FILE_WORD, useClinicalText } from '../text.ts';
import { type Chosen, useChosen } from './chosen.ts';
import { useAttachContext } from './data.ts';
import { MAX_BYTES, MAX_FILES, sha256Of } from './formats.ts';
import { PickTiles } from './pick-tiles.tsx';
import type { AttachmentType, QueuedMeta } from './queue-store.ts';
import { ChosenRow, QueueRow } from './rows.tsx';
import { useUploads } from './uploads.tsx';
import { choiceOf, NO_VISIT, offeredVisit, VISIT_NOW, visitWords } from './visit-choice.ts';

export interface AttachDialogProps {
  patientId: string;
  /** The patient's, for the title and the words after. */
  name: string;
  /** Opened from this visit: offered first. */
  visitId?: string | undefined;
  /** The branch's zone, for «اليوم». */
  zone?: string | undefined;
  onClose: () => void;
}

const TYPES = Object.keys(FILE_WORD) as AttachmentType[];

/** The files of one press of «ارفع»: their batch in the queue, and their small pictures. */
interface Sending {
  batch: string;
  thumbnails: (string | undefined)[];
}

function useVisitItems({ patientId, visitId, zone = DEFAULT_TIME_ZONE }: AttachDialogProps) {
  const text = useClinicalText();
  const online = useOnline();
  const tenantId = useSignedIn()?.tenantId ?? '';
  const context = useAttachContext(tenantId, patientId, online).data;
  const visits = context?.visits ?? [];
  const items = [
    { value: NO_VISIT, label: text('attachVisitNone') },
    // The one it was opened in keeps its name when the list of visits arrives.
    ...(visitId === undefined ? [] : [{ value: visitId, label: text('attachVisitThis') }]),
    ...visits
      .filter((v) => v.id !== visitId)
      .map((v) => ({ value: v.id, label: visitWords(text, v, zone) })),
  ];
  const offered = visitId ?? offeredVisit(context, zone);
  if (offered === VISIT_NOW) items.push({ value: VISIT_NOW, label: text('attachVisitNow') });
  return { context, items, offered };
}

export const metaOf = (
  chosen: Chosen,
  sha256: string,
  shared: Omit<QueuedMeta, keyof OwnMeta>,
) => ({
  ...shared,
  fileName: chosen.name,
  mime: chosen.mime,
  sha256,
  pages: chosen.pages,
  commandId: crypto.randomUUID(),
});
type OwnMeta = Pick<QueuedMeta, 'fileName' | 'mime' | 'sha256' | 'pages' | 'commandId'>;

export function AttachDialog(props: AttachDialogProps) {
  const { patientId, name, zone = DEFAULT_TIME_ZONE, onClose } = props;
  const text = useClinicalText();
  const { queue, view } = useUploads();
  const { context, items, offered } = useVisitItems(props);
  const today = todayIn(zone);
  const [type, setType] = useState<AttachmentType>('lab_result');
  const [date, setDate] = useState<string | null>(today);
  const [visit, setVisit] = useState<string | null>(null);
  const chosen = useChosen(MAX_FILES);
  const [tooMany, setTooMany] = useState(false);
  const [noRoom, setNoRoom] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState<Sending | null>(null);

  const visitValue = visit ?? offered;
  const ready = chosen.files.filter((c) => c.state === 'ready');
  const preparing = chosen.files.some((c) => c.state === 'preparing');
  const left = context ? Math.max(0, context.dailyLimit - context.todayCount) : MAX_FILES;
  const over = context !== undefined && (left === 0 || ready.length > left);
  const dateError =
    date === null ? text('attachDateMissing') : date > today ? text('attachDateFuture') : null;

  const rows = sending === null ? [] : view.files.filter((f) => f.file.batch === sending.batch);
  // The last of them is in the chart (or removed): nothing is left to say here.
  const finished = sending !== null && rows.length === 0;
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (finished) close.current();
  }, [finished]);

  const send = async () => {
    if (!queue || date === null) return;
    setBusy(true);
    setNoRoom(false);
    const words = items.find((i) => i.value === visitValue)?.label ?? null;
    const shared = {
      patientId,
      patientName: name,
      type,
      paperDate: date,
      visit: choiceOf(visitValue),
      visitWords: visitValue === NO_VISIT || visitValue === VISIT_NOW ? null : words,
    };
    try {
      const files = [];
      for (const one of ready) {
        const bytes = await one.blob.arrayBuffer();
        files.push({ meta: metaOf(one, await sha256Of(bytes), shared), bytes });
      }
      const batch = await queue.add(files);
      setSending({ batch, thumbnails: ready.map((c) => c.thumbnail) });
    } catch {
      // The device is full, or refused its storage: nothing of them was kept.
      setNoRoom(true);
    }
    setBusy(false);
  };

  const picking = sending === null;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={text('attachTitle', { name })}
        description={text('attachText', { max: String(MAX_BYTES / 1024 / 1024) })}
        closeLabel={text('attachClose')}
        // Its own side, whatever the button that opened it stands in.
        className="w-(--shifa-size-command) text-start"
      >
        <Select
          label={text('attachType')}
          required
          disabled={!picking}
          items={TYPES.map((t) => ({ value: t, label: text(FILE_WORD[t]) }))}
          value={type}
          onValueChange={(value) => {
            if (value !== null) setType(value as AttachmentType);
          }}
        />
        <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
          <DatePicker
            label={text('attachDate')}
            required
            disabled={!picking}
            value={date}
            max={today}
            maxMessage={text('attachDateFuture')}
            onValueChange={setDate}
          />
          <Select
            label={text('attachVisit')}
            disabled={!picking}
            items={items}
            value={visitValue}
            onValueChange={(value) => {
              setVisit(value);
            }}
          />
          {/* A line of its own: the field says its date in words once it holds one. */}
          <p className="m-0 text-caption leading-body text-text-muted md:col-span-2">
            {text('attachDateHint')}
          </p>
        </div>
        {picking && (
          <PickTiles
            several
            text={text('attachPickText', { max: String(MAX_FILES) })}
            disabled={left === 0 || chosen.files.length >= MAX_FILES}
            onPick={(files) => {
              setTooMany(!chosen.add(files));
            }}
          />
        )}
        {over && picking && (
          <Callout
            tone="warning"
            data-testid="attach-limit"
            title={
              left === 0
                ? text('attachLimitTitle', { limit: String(context.dailyLimit) })
                : text('attachLeftTitle', {
                    left: String(left),
                    limit: String(context.dailyLimit),
                  })
            }
          >
            {text('attachLimitText')}
          </Callout>
        )}
        {tooMany && picking && (
          <Callout tone="info">{text('attachTooMany', { max: String(MAX_FILES) })}</Callout>
        )}
        {noRoom && <Callout tone="danger">{text('attachNoRoom')}</Callout>}
        <div role="group" aria-label={text('attachFiles')} className="flex flex-col gap-2">
          {picking
            ? chosen.files.map((one) => (
                <ChosenRow
                  key={one.id}
                  chosen={one}
                  onRemove={() => {
                    chosen.remove(one.id);
                  }}
                  onRotate={() => {
                    chosen.rotate(one.id);
                  }}
                />
              ))
            : rows.map((row) => (
                <QueueRow
                  key={row.file.id}
                  view={row}
                  thumbnail={sending.thumbnails[row.file.seq]}
                  onRetry={() => void queue?.retry(row.file.id)}
                  onRemove={() => void queue?.remove(row.file.id)}
                />
              ))}
        </div>
        {!picking && (
          <p className="m-0 text-caption leading-body text-text-muted">
            {text(view.durable ? 'attachBackground' : 'attachNotKept')}
          </p>
        )}
        {/* In sight however long the list is: «ارفع» is what sends it. */}
        <DialogActions className="sticky -bottom-(--shifa-inset-surface) -mt-3 -mb-(--shifa-inset-surface) bg-bg-surface pt-3 pb-(--shifa-inset-surface)">
          <Button variant="secondary" onClick={onClose}>
            {text(picking ? 'attachCancel' : 'attachClose')}
          </Button>
          <Button
            variant="primary"
            startIcon="check"
            disabled={
              !picking ||
              busy ||
              queue === null ||
              preparing ||
              ready.length === 0 ||
              over ||
              dateError !== null
            }
            onClick={send}
          >
            {picking && !busy ? text('attachGo', { count: ready.length }) : text('attachGoing')}
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
