// What was written and not sent, in the top bar of every page (slice A-07-16): the notes of visits no
// page here has open, prescriptions' drafts likewise (A-08-08), and the vitals and diagnoses that wait
// or were refused, each with its page, «إعادة المحاولة» and its removal. Beside the upload tray, and drawn like it (`A07Attach`,
// `background`); it goes when nothing waits.
import { Icon, Popover, PopoverContent, PopoverTrigger } from '@shifa/ui';
import { Link } from '@tanstack/react-router';
import { buttonLinkClass } from '../../admin/button-link.tsx';
import { useOnline } from '../../appointments/book/use-booking.ts';
import { useIsPhone } from '../../auth/media.ts';
import { nameOf } from '../diagnosis/model.ts';
import { type DraftContent, drugWords, instructionWords } from '../prescription/model.ts';
import { useDentalText } from '../teeth/text.ts';
import { type ClinicalText, useClinicalText } from '../text.ts';
import { sentValues } from '../vitals/model.ts';
import { NamedValues } from '../vitals/named-values.tsx';
import { KeptRow } from './kept-row.tsx';
import { drugsOf, momentOf, sectionsOf, teethLines } from './left.ts';
import { useDevice } from './provider.tsx';
import { useKeptRemoval } from './removal.tsx';
import {
  type KeptDraft,
  type KeptPrescription,
  type KeptTeethRow,
  type KeptWrite,
} from './store.ts';

/** Online, a note younger than this is on its way from the tab that has it open. */
const FRESH_MS = 10_000;

function writeName(text: ClinicalText, row: KeptWrite): string {
  switch (row.kind) {
    case 'vitals':
      return text('keptVitals', { time: momentOf(row.body.takenAt) });
    case 'diagnosis':
      return text('keptDiagnosis', { name: nameOf(row.named) });
    case 'prescription':
      return text('keptRx', { drugs: drugsOf(text, row) });
    case 'teeth': {
      const { queue, clashes, refused } = row.teeth;
      const count = clashes.reduce((all, c) => all + c.mine.length, queue.length + refused.length);
      return text('keptTeethCount', { count });
    }
  }
}

/** The words of a draft that no page opens any more, whole, to be copied into a new one. */
function KeptLines({ content: { lines, advice } }: { content: DraftContent }) {
  const text = useClinicalText();
  return (
    <ul className="m-0 flex list-none flex-col gap-1 p-0 text-data leading-body select-text">
      {lines.map((line) => (
        <li key={line.id} className="break-words">
          <b className="font-semibold">
            {line.drug === null ? line.free?.name : drugWords(line.drug)}
          </b>
          {[instructionWords(line), line.note.trim()]
            .filter((words) => words !== '')
            .map((words) => ` · ${words}`)}
        </li>
      ))}
      {advice.trim() !== '' && (
        <li className="break-words whitespace-pre-wrap">
          <b className="font-semibold">{text('keptRxAdvice')}</b> · {advice.trim()}
        </li>
      )}
    </ul>
  );
}

/** What stayed on the device of the teeth of a visit that takes nothing more, to be read. */
function KeptTeethLines({ row }: { row: KeptTeethRow }) {
  const dental = useDentalText();
  return (
    <ul className="m-0 list-disc ps-5 text-data leading-body select-text">
      {teethLines(dental, row).map((line, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: two lines may read the same
        <li key={i}>{line}</li>
      ))}
    </ul>
  );
}

export function KeptTray() {
  const text = useClinicalText();
  const online = useOnline();
  const phone = useIsPhone();
  const { device, view } = useDevice();
  const removal = useKeptRemoval();
  if (device === null) return null;
  const open = new Set([...device.openNotes().map((note) => note.visitId), ...device.openDrafts()]);
  // An open page tells of its own words; without a connection they are counted here with the rest.
  const told = (d: KeptDraft | KeptPrescription | KeptTeethRow) =>
    !online || (!open.has(d.id) && (d.problem !== null || Date.now() - d.at > FRESH_MS));
  const drafts = view.drafts.filter(told);
  const writes = view.writes.filter(
    (row) => (row.kind !== 'prescription' && row.kind !== 'teeth') || told(row),
  );
  const rows = [...drafts, ...writes];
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
          {writes.map((row) => {
            const name = writeName(text, row);
            const here = open.has(row.id);
            return (
              <KeptRow
                key={row.id}
                name={name}
                problem={row.problem}
                teeth={row.kind === 'teeth'}
                onRetry={() => void device.retry(row.id)}
                onRemove={
                  here
                    ? undefined
                    : () => {
                        removal.ask(name, () => device.remove('write', row.id));
                      }
                }
              >
                <strong className="text-data leading-body">{row.patientName}</strong>
                <span className="text-caption leading-body text-text-muted">
                  {row.kind === 'prescription' || row.kind === 'teeth'
                    ? `${name} · ${momentOf(row.at)}`
                    : name}
                </span>
                {row.kind === 'vitals' && <NamedValues values={sentValues(row.body.values)} />}
                {row.problem === 'draft_closed' && row.kind === 'prescription' && (
                  <KeptLines content={row.draft.content} />
                )}
                {row.problem === 'visit_signed' && row.kind === 'teeth' && (
                  <KeptTeethLines row={row} />
                )}
                {here ? (
                  <span className="text-caption leading-body">{text('keptOpenNow')}</span>
                ) : row.kind === 'prescription' ? (
                  <span>
                    <Link
                      to="/visits/$id/prescriptions/$prescriptionId"
                      params={{ id: row.visitId, prescriptionId: row.id }}
                      aria-label={text('keptOpenRxOf', { name: row.patientName })}
                      className={buttonLinkClass('ghost')}
                    >
                      {text('keptOpenRx')}
                    </Link>
                  </span>
                ) : (
                  <span>{visit(row.visitId, row.patientName)}</span>
                )}
              </KeptRow>
            );
          })}
        </ul>
      </PopoverContent>
      {removal.question}
    </Popover>
  );
}
