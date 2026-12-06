// The walk-in drawer's buttons (slice A-05-14; split out in A-05-13): «إضافة وطباعة التذكرة» and
// «إضافة دون طباعة» online, «حفظ على الجهاز» and «حفظ وطباعة» offline (the ticket «مؤقت»,
// A-05-16), and after saving «مراجع آخر», «إعادة طباعة» and «تم».
import { Button } from '@shifa/ui';
import { useQueueText } from '../text.ts';

export function WalkInFoot({
  state,
  caption,
  busy,
  ready,
  onAdd,
  onAnother,
  onReprint,
  onClose,
}: {
  state: 'online' | 'offline' | 'saved' | 'savedOffline';
  /** Why the walk-in cannot be added yet, or null. */
  caption: string | null;
  busy: boolean;
  ready: boolean;
  onAdd: (print: boolean) => void;
  onAnother: () => void;
  onReprint: () => void;
  onClose: () => void;
}) {
  const text = useQueueText();
  if (state === 'saved' || state === 'savedOffline') {
    return (
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" startIcon="plus" onClick={onAnother}>
          {text('walkInAnother')}
        </Button>
        <Button variant="secondary" startIcon="printer" onClick={onReprint}>
          {text('walkInReprint')}
        </Button>
        <Button variant="primary" onClick={onClose}>
          {text('walkInDone')}
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {caption !== null && <span className="me-auto text-caption text-text-muted">{caption}</span>}
      <Button variant="ghost" onClick={onClose}>
        {text('cancel')}
      </Button>
      {state === 'offline' ? (
        <>
          <Button
            variant="secondary"
            disabled={!ready}
            loading={busy}
            onClick={() => {
              onAdd(false);
            }}
          >
            {text('walkInSaveOffline')}
          </Button>
          <Button
            variant="primary"
            startIcon="printer"
            disabled={!ready}
            loading={busy}
            onClick={() => {
              onAdd(true);
            }}
          >
            {text('walkInSaveOfflinePrint')}
          </Button>
        </>
      ) : (
        <>
          <Button
            variant="secondary"
            disabled={!ready}
            loading={busy}
            onClick={() => {
              onAdd(false);
            }}
          >
            {text('walkInAdd')}
          </Button>
          <Button
            variant="primary"
            startIcon="printer"
            disabled={!ready}
            loading={busy}
            onClick={() => {
              onAdd(true);
            }}
          >
            {text('walkInAddPrint')}
          </Button>
        </>
      )}
    </div>
  );
}
