// What was written and not sent, in the top bar of every page (slice A-07-16): the notes of visits no
// page here has open, and the vitals and diagnoses that wait or were refused, each with its visit,
// «إعادة المحاولة» and its removal. Beside the upload tray, and drawn like it (`A07Attach`,
// `background`); it goes when nothing waits.
import { Icon, Popover, PopoverContent, PopoverTrigger } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { buttonLinkClass } from '../../admin/button-link.tsx';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { useIsPhone } from '../../auth/media.ts';
import { nameOf } from '../diagnosis/model.ts';
import { useClinicalText } from '../text.ts';
import { sentValues } from '../vitals/model.ts';
import { NamedValues } from '../vitals/named-values.tsx';
import { KeptRow } from './kept-row.tsx';
import { momentOf, sectionsOf } from './left.ts';
import { useDevice } from './provider.tsx';
import { useKeptRemoval } from './removal.tsx';

/** Online, a note younger than this is on its way from the tab that has it open. */
const FRESH_MS = 10_000;

export function KeptTray() {
  const text = useClinicalText();
  const online = useOnline();
  const phone = useIsPhone();
  const { device, view } = useDevice();
  const removal = useKeptRemoval();
  if (device === null) return null;
  const open = new Set(device.openNotes().map((note) => note.visitId));
  // An open visit tells of its own note; without a connection it is counted here with the rest.
  const drafts = view.drafts.filter(
    (d) => !online || (!open.has(d.id) && (d.problem !== null || Date.now() - d.at > FRESH_MS)),
  );
  const rows = [...drafts, ...view.writes];
  if (rows.length === 0) return null;
  const stopped = rows.filter((row) => row.problem !== null).length;
  const words = stopped
    ? text('keptTrayStopped', { count: stopped })
    : text('keptTrayWaiting', { count: rows.length });
  const visit = (id: string | null, name: string) =>
    id !== null && (
      <Link
        to="/visits/$id"
        params={{ id }}
        aria-label={text('keptOpenVisitOf', { name })}
        className={buttonLinkClass('ghost')}
      >
        {text('keptOpenVisit')}
      </Link>
    );
  return (
    <Popover>
      <PopoverTrigger
        variant="ghost"
        startIcon={stopped ? 'warning' : online ? 'cloud-check' : 'wifi-slash'}
        className="h-(--shifa-size-control-sm) shrink-0 rounded-pill border border-border-default px-3 text-data tabular-nums"
      >
        {phone ? (
          <>
            <span aria-hidden="true">{stopped || rows.length}</span>
            <span className="sr-only">{words}</span>
          </>
        ) : (
          words
        )}
      </PopoverTrigger>
      <PopoverContent title={text('keptTray')} className="w-(--shifa-size-dialog)">
        {[
          ...(stopped > 0 ? (['keptTrayDecide'] as const) : []),
          ...(rows.length > stopped ? (['keptTrayText'] as const) : []),
        ].map((line) => (
          <p
            key={line}
            className="m-0 flex items-start gap-2 text-caption leading-body text-text-muted"
          >
            <Icon name={line === 'keptTrayText' ? 'info' : 'warning'} />
            <span>{text(line)}</span>
          </p>
        ))}
        <ul className="m-0 flex list-none flex-col p-0">
          {drafts.map((draft) => {
            const name = text('keptNote', { sections: sectionsOf(text, draft) });
            return (
              <KeptRow
                key={draft.id}
                name={name}
                problem={draft.problem}
                // The page that has it open would write it here again.
                onRemove={
                  open.has(draft.id)
                    ? undefined
                    : () => {
                        removal.ask(name, () => device.remove('draft', draft.id));
                      }
                }
              >
                <strong className="text-data leading-body">{draft.patientName}</strong>
                <span className="text-caption leading-body text-text-muted">
                  {name} · {momentOf(draft.at)}
                </span>
                {open.has(draft.id) ? (
                  <span className="text-caption leading-body">{text('keptOpenNow')}</span>
                ) : (
                  <span>{visit(draft.id, draft.patientName)}</span>
                )}
              </KeptRow>
            );
          })}
          {view.writes.map((row) => {
            const name =
              row.kind === 'vitals'
                ? text('keptVitals', { time: momentOf(row.body.takenAt) })
                : text('keptDiagnosis', { name: nameOf(row.named) });
            return (
              <KeptRow
                key={row.id}
                name={name}
                problem={row.problem}
                onRetry={() => void device.retry(row.id)}
                onRemove={() => {
                  removal.ask(name, () => device.remove('write', row.id));
                }}
              >
                <strong className="text-data leading-body">{row.patientName}</strong>
                <span className="text-caption leading-body text-text-muted">{name}</span>
                {row.kind === 'vitals' && <NamedValues values={sentValues(row.body.values)} />}
                <span>{visit(row.visitId, row.patientName)}</span>
              </KeptRow>
            );
          })}
        </ul>
      </PopoverContent>
      {removal.question}
    </Popover>
  );
}
