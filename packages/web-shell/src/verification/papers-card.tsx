// «الأوراق» (slice A-11a-03; `A11Verify`, approved 2026-12-24; spec A-11a criteria 1, 3): one row a
// paper, with what the platform wrote about a returned one, and why a chosen file did not go.
import { VERIFICATION_RULES } from '@shifa/contracts';
import { PaperRow, type PaperRowProps } from '@shifa/ui';
import { useRef } from 'react';
import { ACCEPT, megabytes } from '../clinical/files/formats.ts';
import { Panel } from '../clinical/panel.tsx';
import { ltr } from '../public-page/text.ts';
import type { PaperKind, Verification } from './data.ts';
import type { Mode } from './request-draft.ts';
import type { PaperRefusal } from './send-paper.ts';
import { useVerificationText, type VerificationText, whenWords } from './text.ts';
import type { PaperStep, PaperSteps } from './use-papers.ts';

export const PAPER = {
  identity: 'paperIdentity',
  degree: 'paperDegree',
  licence: 'paperLicence',
} as const;
const NEW_PAPER = {
  identity: 'paperNewIdentity',
  degree: 'paperNewDegree',
  licence: 'paperNewLicence',
} as const;

const PDF = ltr('PDF');
const MAX_MB = VERIFICATION_RULES.paperMaxBytes / 1024 / 1024;
const size = (bytes: number) => megabytes(bytes).replace(/\.0$/, '');

function refusalWords(text: VerificationText, refusal: PaperRefusal): string {
  switch (refusal.why) {
    case 'large':
      return text('paperTooLarge', { size: size(refusal.bytes), max: MAX_MB });
    case 'type':
      return text('paperWrongType', { pdf: PDF });
    case 'heic':
      return text('paperHeic', { heic: ltr('HEIC'), jpeg: ltr('JPEG') });
    case 'unreadable':
      return text('paperUnreadable');
    case 'limited':
      return text('paperLimited');
    case 'lost':
    case 'closed':
      return text('paperLost');
  }
}

type Row = Pick<PaperRowProps, 'state' | 'detail' | 'note'>;

function rowOf(
  text: VerificationText,
  mode: Mode,
  paper: Verification['papers'][number] | undefined,
  step: PaperStep | undefined,
): Row {
  if (step?.kind === 'preparing') return { state: 'uploading', detail: text('paperPreparing') };
  if (step?.kind === 'sending')
    return {
      state: 'uploading',
      detail: text('paperSending', { percent: step.percent, size: size(step.bytes) }),
    };
  if (step?.kind === 'refused')
    return { state: 'rejected', detail: refusalWords(text, step.refusal) };
  const at = paper?.uploadedAt ?? null;
  const added = at === null ? undefined : text('paperAdded', { when: whenWords(text, at) });
  if (paper?.state === 'ready')
    return {
      state: 'ready',
      detail:
        step === undefined
          ? added
          : text(step.pdf ? 'paperPdf' : 'paperPicture', { pdf: PDF, size: size(step.bytes) }),
    };
  if (paper?.state === 'returned')
    return {
      state: 'returned',
      detail: added,
      // The sentence has its own full stop.
      note:
        paper.note === null
          ? undefined
          : text('paperReturned', { note: paper.note.replace(/[.\s]+$/, '') }),
    };
  // Of a request sent back, the rest was read and stays; a change needs a paper of its own.
  if (mode === 'returned') return { state: 'accepted', detail: added };
  return { state: 'missing' };
}

function OnePaper({
  row,
  title,
  locked,
  onFile,
}: {
  row: Row;
  title: string;
  locked: boolean;
  onFile: (file: File) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const pickable = row.state !== 'accepted' && row.state !== 'in_review';
  return (
    <>
      <PaperRow
        {...row}
        title={title}
        disabled={locked}
        onPick={pickable ? () => input.current?.click() : undefined}
      />
      <input
        ref={input}
        type="file"
        hidden
        tabIndex={-1}
        aria-label={title}
        accept={ACCEPT}
        onChange={(event) => {
          const file = event.target.files?.[0];
          // The same file can be chosen again.
          event.target.value = '';
          if (file) onFile(file);
        }}
      />
    </>
  );
}

export function PapersCard({
  state,
  mode,
  kinds,
  steps,
  locked,
  onFile,
}: {
  state: Verification;
  mode: Mode;
  kinds: readonly PaperKind[];
  steps: PaperSteps;
  locked: boolean;
  onFile: (kind: PaperKind, file: File) => void;
}) {
  const text = useVerificationText();
  const names = mode === 'edit' || mode === 'renew' ? NEW_PAPER : PAPER;
  return (
    <Panel title={text('papersTitle')} caption={text('papersText', { pdf: PDF, max: MAX_MB })}>
      <div className="flex flex-col gap-3">
        {kinds.map((kind) => (
          <OnePaper
            key={kind}
            title={text(names[kind])}
            row={rowOf(
              text,
              mode,
              state.papers.find((p) => p.kind === kind),
              steps[kind],
            )}
            locked={locked}
            onFile={(file) => {
              onFile(kind, file);
            }}
          />
        ))}
      </div>
    </Panel>
  );
}
