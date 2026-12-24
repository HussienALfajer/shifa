// «الأدوية» (slice A-08-06; `A08Prescription`; spec A-08 criteria 5–8, 13–16, 38–42): the lines in the
// order printed, the ways to add one, and what the allergy check asks of each. Every change can be
// taken back from the strip that says it.
import type { Schemas } from '@shifa/api-client-ts';
import { PRESCRIPTION_RULES } from '@shifa/contracts';
import { Button, EmptyState, PrescriptionLine, PrescriptionLineList, useToast } from '@shifa/ui';
import type { UseQueryResult } from '@tanstack/react-query';
import { type ReactNode, useRef, useState } from 'react';
import { wallClock } from '../../appointments/time.ts';
import { useBelowDesktop, useIsTouch } from '../../auth/media.ts';
import { useShell } from '../../providers.tsx';
import type { Alert } from '../alerts.tsx';
import type { Visit } from '../data.ts';
import { Panel } from '../panel.tsx';
import { dateOn, useClinicalText } from '../text.ts';
import { alertOf, badgesOf, checkOf, knownAgents, type Sex, safetyOf } from './checks.ts';
import {
  acknowledger,
  type DrugStart,
  type LastPrescription,
  type RxTemplate,
  sameDrug,
  useTemplateAdded,
  useUsualDose,
} from './data.ts';
import type { DeviceCheck } from './device-check.ts';
import { ClinicDrugDialog, TemplateDialog } from './dialogs.tsx';
import type { DraftSaver, DraftView } from './draft-saver.ts';
import { DrugField } from './drug-field.tsx';
import { FillFrom } from './fill-from.tsx';
import { LineEditor } from './line-editor.tsx';
import {
  type Added,
  type Dose,
  type DraftLine,
  type Drug,
  drugLine,
  duplicatesOf,
  freeLine,
  instructionWords,
  missingOf,
  nameOf,
  piecesOf,
  withCopied,
} from './model.ts';
import { drugsCount, FORM_WORD, missingWords, type RxText, useRxText } from './text.ts';
import { UndoStrip } from './undo-strip.tsx';
import type { Change, Undo } from './use-undo.ts';

/** What was added from `from`, and what was not. */
export function addedWords(text: RxText, { count, left }: Added, from: string): string {
  if (count === 0) return text(left === 'room' ? 'addedNoRoom' : 'addedNone', { from });
  const added = text('added', { count, from });
  if (left === 'none') return added;
  return text(left === 'room' ? 'addedFull' : 'addedSome', { added });
}

export interface DrugsCardProps {
  tenantId: string;
  prescriptionId: string;
  visit: Visit;
  saver: DraftSaver;
  view: DraftView;
  alerts: readonly Alert[];
  sex: Sex;
  writing: boolean;
  online: boolean;
  start: DrugStart | undefined;
  last: LastPrescription | null;
  templates: UseQueryResult<Schemas['MyRxTemplates']>;
  bundle: ReactNode;
  change: Change;
  undo: Undo | null;
  /** Without a connection: the device's own word about a drug. */
  check: DeviceCheck | null;
  onUndoClose: () => void;
  /** The allergy met is not the one shown any more. */
  reread: () => void;
}

export function DrugsCard(props: DrugsCardProps) {
  const { tenantId, visit, view, writing, online, start, change, undo } = props;
  const text = useRxText();
  const toast = useToast();
  const touch = useIsTouch();
  const place = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [asking, setAsking] = useState<
    { kind: 'drug'; name: string } | { kind: 'template' } | null
  >(null);
  const templateAdded = useTemplateAdded(tenantId);
  const { lines } = view;
  const full = lines.length >= PRESCRIPTION_RULES.linesMax;

  const add = (line: DraftLine, edit: boolean) => {
    change((c) => ({ ...c, lines: [...c.lines, line] }), { now: true });
    setEditing(edit ? line.id : null);
  };
  const copy = (added: Added, from: string, templateId?: string) => {
    setEditing(null);
    change(
      added.count === 0 ? null : (c) => ({ ...c, lines: added.lines }),
      { now: true, ...(templateId === undefined ? {} : { templateId }) },
      addedWords(text, added, from),
    );
  };
  const done = () => {
    setEditing(null);
    // On to the next drug; a phone's keyboard would only cover the lines.
    if (!touch) place.current?.querySelector('input')?.focus();
  };

  const caption =
    lines.length === 0
      ? text('drugsUpTo', { max: PRESCRIPTION_RULES.linesMax })
      : text('drugsCaption', {
          drugs: drugsCount(text, lines.length),
          max: PRESCRIPTION_RULES.linesMax,
        });
  return (
    <Panel
      data-testid="rx-drugs"
      title={text('drugs')}
      caption={caption}
      action={
        writing &&
        lines.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            startIcon="plus"
            disabled={!online}
            onClick={() => {
              setAsking({ kind: 'template' });
            }}
          >
            {text('templateSave')}
          </Button>
        )
      }
    >
      {writing && (
        <div ref={place} className="flex flex-col gap-4">
          <DrugField
            prescriptionId={props.prescriptionId}
            start={start}
            full={full}
            online={online}
            check={props.check}
            onAdd={(drug: Drug, dose: Dose | null, edit) => {
              add(drugLine(drug, dose), edit);
            }}
            onFree={(name) => {
              add(freeLine(name), true);
            }}
            onNew={(name) => {
              setAsking({ kind: 'drug', name });
            }}
          />
          {!full && (
            <FillFrom
              last={props.last}
              lastDate={props.last === null ? '' : dateOn(props.last.issuedAt, visit.timeZone)}
              templates={props.templates}
              bundle={props.bundle}
              online={online}
              onLast={({ issuedAt, lines: from }) => {
                const date = dateOn(issuedAt, visit.timeZone);
                copy(withCopied(lines, from, { kind: 'copied', date }), text('fromLast'));
              }}
              onTemplate={(template: RxTemplate) => {
                copy(
                  withCopied(lines, template.lines, null),
                  text('fromTemplate', { name: template.name }),
                  template.id,
                );
              }}
            />
          )}
        </div>
      )}
      {writing && undo !== null && <UndoStrip undo={undo} onClose={props.onUndoClose} />}
      {lines.length === 0 ? (
        writing ? (
          <EmptyState
            icon="medicines"
            title={text('drugsEmptyTitle')}
            // Only what is there to start from.
            description={
              props.last === null && (start?.favourites.length ?? 0) === 0
                ? text('drugsEmptyFirst')
                : text('drugsEmptyText', { sex: props.sex })
            }
          />
        ) : (
          <p className="m-0 text-data leading-body text-text-muted">{text('drugsNone')}</p>
        )
      ) : (
        <Lines {...props} editing={writing ? editing : null} onEditing={setEditing} onDone={done} />
      )}
      {asking?.kind === 'drug' && (
        <ClinicDrugDialog
          name={asking.name}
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
      {asking?.kind === 'template' && (
        <TemplateDialog
          lines={lines}
          online={online}
          onClose={() => {
            setAsking(null);
          }}
          onSaved={(template) => {
            setAsking(null);
            templateAdded(template);
            toast.show({
              type: 'success',
              title: text('templateSaved', { name: template.name }),
            });
          }}
        />
      )}
    </Panel>
  );
}

const moved = (lines: readonly DraftLine[], from: number, by: -1 | 1): DraftLine[] => {
  const next = [...lines];
  const [line] = next.splice(from, 1);
  if (line !== undefined) next.splice(from + by, 0, line);
  return next;
};

function Lines({
  tenantId,
  prescriptionId,
  visit,
  saver,
  view,
  alerts,
  sex,
  writing,
  online,
  start,
  change,
  reread,
  editing,
  onEditing,
  onDone,
}: DrugsCardProps & {
  editing: string | null;
  onEditing: (id: string | null) => void;
  onDone: () => void;
}) {
  const text = useRxText();
  const clinical = useClinicalText();
  const toast = useToast();
  const narrow = useBelowDesktop();
  const { shell } = useShell();
  const usual = useUsualDose(tenantId);
  const [starring, setStarring] = useState(false);
  const { lines } = view;
  const known = knownAgents(view, alerts).length;
  const duplicates = duplicatesOf(lines);
  const several = lines.length > 1;

  const put = (line: DraftLine) => {
    change((c) => ({ ...c, lines: c.lines.map((l) => (l.id === line.id ? line : l)) }));
  };
  const remove = (line: DraftLine) => {
    if (editing === line.id) onEditing(null);
    change(
      (c) => ({ ...c, lines: c.lines.filter((l) => l.id !== line.id) }),
      {},
      text('removed', { name: nameOf(line) }),
    );
  };
  const acknowledge = async (line: DraftLine, reason: string) => {
    const end = await saver.acknowledge(
      line.id,
      acknowledger(shell.api, prescriptionId, line.id, reason),
    );
    if (end === 'changed') reread();
    if (end === 'failed' || end === 'unsaved')
      toast.show({
        type: 'error',
        title: text(end === 'failed' ? 'ackFailed' : 'ackSaveFirst'),
      });
  };
  const star = async (drug: Drug, dose: Dose) => {
    setStarring(true);
    const end = await usual(drug, dose);
    setStarring(false);
    if (end !== 'done')
      toast.show({ type: 'error', title: text(end === 'limit' ? 'usualLimit' : 'usualFailed') });
  };

  return (
    <PrescriptionLineList aria-label={text('drugs')}>
      {lines.map((line, i) => {
        const { drug, dose } = line;
        const safety = safetyOf(line, view);
        const missing = missingOf(line);
        const pieces = piecesOf(line);
        const acknowledgement = safety?.acknowledgement ?? null;
        const open = editing === line.id;
        const move = {
          up: i > 0,
          down: i < lines.length - 1,
          onMove: (by: -1 | 1) => {
            change((c) => ({ ...c, lines: moved(c.lines, i, by) }));
          },
        };
        const starred = start?.favourites.find((f) => drug !== null && sameDrug(f.drug, drug));
        return (
          <PrescriptionLine
            key={line.id}
            index={i + 1}
            name={nameOf(line)}
            {...(drug === null
              ? {}
              : { strength: drug.strength ?? undefined, form: text(FORM_WORD[drug.form]) })}
            instruction={instructionWords(line)}
            {...(missing.length > 0 ? { missing: missingWords(text, missing) } : {})}
            {...(pieces === null ? {} : { quantity: pieces })}
            {...(line.note.trim() === '' ? {} : { note: line.note.trim() })}
            badges={badgesOf(text, line, {
              check: checkOf(safety, known),
              duplicate: duplicates.has(line.id),
            })}
            alert={alertOf(text, clinical, line, safety)}
            {...(acknowledgement === null
              ? {}
              : {
                  acknowledged: {
                    reason: acknowledgement.reason,
                    by: `${visit.doctor.name} ${wallClock(acknowledgement.at, visit.timeZone)}`,
                  },
                })}
            reasons={[text('reasonTaken', { sex }), text('reasonBenefit'), text('reasonNoOther')]}
            reasonMaxLength={PRESCRIPTION_RULES.reasonMax}
            readOnly={!writing}
            editing={open}
            {...(several && !narrow ? { move, onMove: move.onMove } : {})}
            onEdit={() => {
              if (open) onDone();
              else onEditing(line.id);
            }}
            onRemove={() => {
              remove(line);
            }}
            onAcknowledge={(reason) => acknowledge(line, reason)}
          >
            {open && (
              <LineEditor
                line={line}
                onChange={(next) => {
                  // Looked at: what asked for it is done.
                  put({ ...next, mark: null });
                }}
                onDone={() => {
                  if (line.mark !== null) put({ ...line, mark: null });
                  onDone();
                }}
                {...(several && narrow ? { move } : {})}
                {...(drug === null || dose === null || !online
                  ? {}
                  : {
                      usual: {
                        saved:
                          starred !== undefined &&
                          JSON.stringify(starred.dose) === JSON.stringify(dose),
                        busy: starring,
                        onSave: () => void star(drug, dose),
                      },
                    })}
              />
            )}
          </PrescriptionLine>
        );
      })}
    </PrescriptionLineList>
  );
}
