// The drugs of a template or a bundle while it is written (slice A-08-07; `A08Templates`; spec A-08
// criteria 17, 45): the prescription's own search, lines and editor (A-08-06), without a patient, so
// without an allergy check. A drug the lists offer no more says so until it is replaced.
import { PRESCRIPTION_RULES } from '@shifa/contracts';
import { PrescriptionLine, PrescriptionLineList } from '@shifa/ui';
import { useRef, useState } from 'react';
import { useBelowDesktop, useIsTouch } from '../../auth/media.ts';
import { Nothing } from '../panel.tsx';
import { badgesOf } from '../prescription/checks.ts';
import type { DrugStart } from '../prescription/data.ts';
import { ClinicDrugDialog } from '../prescription/dialogs.tsx';
import { DrugField } from '../prescription/drug-field.tsx';
import { LineEditor } from '../prescription/line-editor.tsx';
import {
  type DraftLine,
  drugLine,
  duplicatesOf,
  freeLine,
  instructionWords,
  missingOf,
  nameOf,
  piecesOf,
} from '../prescription/model.ts';
import { FORM_WORD, missingWords, useRxText } from '../prescription/text.ts';
import { isGone } from './model.ts';
import { useTemplateText } from './text.ts';

export function TemplateLines({
  lines,
  start,
  online,
  onChange,
}: {
  lines: readonly DraftLine[];
  start: DrugStart | undefined;
  online: boolean;
  onChange: (lines: readonly DraftLine[]) => void;
}) {
  const text = useTemplateText();
  const rx = useRxText();
  const touch = useIsTouch();
  const narrow = useBelowDesktop();
  const place = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const duplicates = duplicatesOf(lines);
  const several = lines.length > 1;
  const add = (line: DraftLine, edit: boolean) => {
    onChange([...lines, line]);
    setEditing(edit ? line.id : null);
  };
  const done = () => {
    setEditing(null);
    if (!touch) place.current?.querySelector('input')?.focus();
  };
  return (
    <div ref={place} className="flex flex-col gap-4">
      {lines.length === 0 ? (
        <Nothing>{text('drugsNone')}</Nothing>
      ) : (
        <PrescriptionLineList aria-label={text('drugs')}>
          {lines.map((line, i) => {
            const { drug } = line;
            const missing = missingOf(line);
            const pieces = piecesOf(line);
            const open = editing === line.id;
            const move = {
              up: i > 0,
              down: i < lines.length - 1,
              onMove: (by: -1 | 1) => {
                const next = lines.filter((l) => l.id !== line.id);
                onChange([...next.slice(0, i + by), line, ...next.slice(i + by)]);
              },
            };
            // Said here as what to do about it, not as a prescription says it.
            const listed: DraftLine =
              drug === null ? line : { ...line, drug: { ...drug, state: 'active' } };
            return (
              <PrescriptionLine
                key={line.id}
                index={i + 1}
                name={nameOf(line)}
                {...(drug === null
                  ? {}
                  : { strength: drug.strength ?? undefined, form: rx(FORM_WORD[drug.form]) })}
                instruction={instructionWords(line)}
                {...(missing.length > 0 ? { missing: missingWords(rx, missing) } : {})}
                {...(pieces === null ? {} : { quantity: pieces })}
                {...(line.note.trim() === '' ? {} : { note: line.note.trim() })}
                badges={[
                  ...badgesOf(rx, listed, {
                    check: 'clear',
                    duplicate: duplicates.has(line.id),
                  }),
                  ...(isGone(line)
                    ? [{ label: text('lineWithdrawn'), tone: 'warning' as const }]
                    : []),
                ]}
                editing={open}
                {...(several && !narrow ? { move, onMove: move.onMove } : {})}
                onEdit={() => {
                  if (open) done();
                  else setEditing(line.id);
                }}
                onRemove={() => {
                  if (open) setEditing(null);
                  onChange(lines.filter((l) => l.id !== line.id));
                }}
              >
                {open && (
                  <LineEditor
                    line={line}
                    onChange={(next) => {
                      onChange(lines.map((l) => (l.id === next.id ? next : l)));
                    }}
                    onDone={done}
                    {...(several && narrow ? { move } : {})}
                  />
                )}
              </PrescriptionLine>
            );
          })}
        </PrescriptionLineList>
      )}
      <DrugField
        prescriptionId={null}
        start={start}
        full={lines.length >= PRESCRIPTION_RULES.linesMax}
        online={online}
        check={null}
        onAdd={(drug, dose, edit) => {
          add(drugLine(drug, dose), edit);
        }}
        onFree={(name) => {
          add(freeLine(name), true);
        }}
        onNew={setAsking}
      />
      {asking !== null && (
        <ClinicDrugDialog
          name={asking}
          online={online}
          onClose={() => {
            setAsking(null);
          }}
          onAdded={(drug) => {
            setAsking(null);
            add(drugLine(drug), true);
          }}
        />
      )}
    </div>
  );
}
