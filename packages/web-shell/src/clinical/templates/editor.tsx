// A template or a bundle written in «قوالبي وباقاتي» (slice A-08-07; `A08Templates` states `editTpl`,
// `newBundle`, `copyShared`, `dupName`; spec A-08 criteria 17, 45): new, one's own, or a copy that is
// saved as one's own. Saved only when asked; a refusal keeps every word here.
import { BUNDLE_RULES, PRESCRIPTION_RULES } from '@shifa/contracts';
import type { TemplatesKey } from '@shifa/i18n';
import { Button, Callout, Checkbox, Input, Textarea, ToggleChip, useToast } from '@shifa/ui';
import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useShell } from '../../providers.tsx';
import { Panel } from '../panel.tsx';
import type { DrugStart } from '../prescription/data.ts';
import { LeaveQuestion } from '../prescription/leave-question.tsx';
import { type Base, baseOf, keep, versionNow } from './data.ts';
import { BundleDiagnoses } from './diagnoses.tsx';
import { TemplateLines } from './lines.tsx';
import {
  draftOfEditing,
  type Editing,
  type FollowUpAfter,
  type TemplateDraft,
  templateKey,
  type WhyNot,
  whyNot,
} from './model.ts';
import { type TemplateText, useTemplateText } from './text.ts';

const FOLLOW_UPS = [
  [null, 'followUpNone'],
  ['1w', 'week'],
  ['2w', 'weeks2'],
  ['1m', 'month'],
  ['3m', 'months3'],
] as const satisfies [FollowUpAfter | null, TemplatesKey][];

function headOf(text: TemplateText, editing: Editing): { title: string; caption: string } {
  const template = editing.kind === 'template';
  if (editing.from === 'new')
    return {
      title: text(template ? 'templateNew' : 'bundleNew'),
      caption: text(template ? 'templateNewText' : 'bundleNewText'),
    };
  if (editing.from === 'own')
    return {
      title: text(template ? 'templateEdit' : 'bundleEdit'),
      caption: text('editText'),
    };
  return editing.from === 'platform'
    ? {
        title: text('templateCopyTitle', { name: editing.item.nameAr }),
        caption: text('templateCopyText'),
      }
    : {
        title: text('bundleCopyTitle', { name: editing.item.name }),
        caption: text('bundleCopyText'),
      };
}

type Problem = WhyNot | 'nameTaken' | 'limit' | 'refused' | 'failed' | 'stale';

function Part({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <div
      role="group"
      aria-labelledby={id}
      className="flex min-w-0 flex-col gap-3 border-t border-border-default pt-4"
    >
      <h3 id={id} className="m-0 text-body leading-heading font-semibold">
        {title}
      </h3>
      {children}
    </div>
  );
}

export function TemplateEditor({
  editing,
  limit,
  start,
  online,
  onSaved,
  onClose,
}: {
  editing: Editing;
  /** How many of its kind one may have. */
  limit: number;
  start: DrugStart | undefined;
  online: boolean;
  onSaved: () => void;
  onClose: () => void;
}) {
  const text = useTemplateText();
  const toast = useToast();
  const { shell } = useShell();
  const { kind } = editing;
  const [draft, setDraft] = useState<TemplateDraft>(() =>
    draftOfEditing(editing, (name) => text('copyName', { name })),
  );
  const [base, setBase] = useState<Base | null>(() => baseOf(editing));
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  // One command until something is changed: pressed again after a lost answer it keeps one.
  const command = useRef({ id: crypto.randomUUID(), key: '' });
  const nameField = useRef<HTMLDivElement>(null);
  useEffect(() => {
    nameField.current?.querySelector('input')?.focus();
  }, []);
  const set = (part: Partial<TemplateDraft>) => {
    setProblem((p) => (p === 'stale' ? p : null));
    setDraft((d) => ({ ...d, ...part }));
  };

  // What leaving the page asks: nothing here is saved by itself.
  const key = templateKey(draft);
  const leaving = useRef({ first: key, now: key });
  leaving.current.now = key;
  const saver = useMemo(
    () => ({
      get unsaved() {
        return leaving.current.now !== leaving.current.first;
      },
      flush: () => Promise.resolve(false),
    }),
    [],
  );

  const save = async () => {
    const why = whyNot(kind, draft);
    if (why !== null) {
      setProblem(why);
      if (why === 'whyName') nameField.current?.querySelector('input')?.focus();
      return;
    }
    if (command.current.key !== key) command.current = { id: crypto.randomUUID(), key };
    setProblem(null);
    setBusy(true);
    const result = await keep(shell.api, kind, draft, { base, commandId: command.current.id });
    if (result.kind === 'ok') {
      setBusy(false);
      leaving.current.first = key;
      toast.show({ type: 'success', title: text('saved', { name: draft.name.trim() }) });
      onSaved();
      return;
    }
    if (result.kind === 'noAnswer') setProblem('failed');
    else if (base !== null && (result.code === 'stale' || result.status === 404)) {
      // Changed or deleted on another device: the next press is over what is there now.
      const now = await versionNow(shell.api, kind, base.id);
      if (now === undefined) setProblem('failed');
      else {
        setBase(now);
        setProblem('stale');
      }
    } else if (result.code === 'name_taken') {
      setProblem('nameTaken');
      nameField.current?.querySelector('input')?.focus();
    } else if (result.code === 'limit_reached') setProblem('limit');
    else setProblem(result.status === 400 ? 'refused' : 'failed');
    setBusy(false);
  };

  const template = kind === 'template';
  const { title, caption } = headOf(text, editing);
  const nameError =
    problem === 'whyName'
      ? text('whyName')
      : problem === 'nameTaken'
        ? text(template ? 'templateNameTaken' : 'bundleNameTaken')
        : null;
  return (
    <Panel data-testid="template-editor" title={title} caption={caption}>
      <div className="flex flex-col gap-4">
        <div ref={nameField}>
          <Input
            label={text('name')}
            hint={text('nameHint')}
            dir="auto"
            required
            value={draft.name}
            maxLength={template ? PRESCRIPTION_RULES.templateNameMax : BUNDLE_RULES.nameMax}
            onValueChange={(name) => {
              set({ name });
            }}
            {...(nameError === null ? {} : { error: nameError })}
          />
        </div>
        {!template && (
          <Part title={text('diagnoses')}>
            <BundleDiagnoses
              diagnoses={draft.diagnoses}
              online={online}
              onChange={(diagnoses) => {
                set({ diagnoses });
              }}
            />
          </Part>
        )}
        <Part title={text('drugs')}>
          <TemplateLines
            lines={draft.lines}
            start={start}
            online={online}
            onChange={(lines) => {
              set({ lines });
            }}
          />
        </Part>
        {!template && (
          <>
            <div className="border-t border-border-default pt-4">
              <Textarea
                label={text('advice')}
                dir="auto"
                value={draft.advice}
                maxLength={BUNDLE_RULES.adviceMax}
                onValueChange={(advice) => {
                  set({ advice });
                }}
              />
            </div>
            <Part title={text('followUp')}>
              <div className="flex flex-wrap gap-2">
                {FOLLOW_UPS.map(([value, word]) => (
                  <ToggleChip
                    key={word}
                    pressed={draft.followUp === value}
                    onClick={() => {
                      set({ followUp: value });
                    }}
                  >
                    {text(word)}
                  </ToggleChip>
                ))}
              </div>
            </Part>
            <div className="border-t border-border-default pt-2">
              <Checkbox
                checked={draft.shared}
                description={text('shareText')}
                onCheckedChange={(shared) => {
                  set({ shared });
                }}
              >
                {text('share')}
              </Checkbox>
            </div>
          </>
        )}
        <Said problem={problem} template={template} limit={limit} />
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="primary"
            startIcon="check"
            loading={busy}
            disabled={!online}
            onClick={save}
          >
            {text(problem === 'stale' ? 'saveOver' : 'save')}
          </Button>
          <Button variant="ghost" disabled={busy} onClick={onClose}>
            {text('leave')}
          </Button>
        </div>
      </div>
      <LeaveQuestion
        saver={saver}
        view={{ state: { kind: 'editing' } }}
        online={online}
        words={{
          title: text('leaveTitle'),
          text: text('leaveTextUnsaved'),
          stay: text('leaveStay'),
          go: text('leave'),
        }}
      />
    </Panel>
  );
}

/** Above the buttons, where the press that asked for it was. */
function Said({
  problem,
  template,
  limit,
}: {
  problem: Problem | null;
  template: boolean;
  limit: number;
}) {
  const text = useTemplateText();
  switch (problem) {
    case null:
    case 'whyName':
    case 'nameTaken':
      return null;
    case 'whyEmptyTemplate':
    case 'whyEmptyBundle':
    case 'whyInstruction':
      return <Callout tone="warning">{text(problem)}</Callout>;
    case 'limit':
      return (
        <Callout
          tone="warning"
          title={text(template ? 'templateLimitTitle' : 'bundleLimitTitle', { limit })}
        >
          {text(template ? 'templateLimitText' : 'bundleLimitText')}
        </Callout>
      );
    case 'stale':
      return (
        <Callout data-testid="template-stale" tone="warning" title={text('saveStaleTitle')}>
          {text('saveStaleText')}
        </Callout>
      );
    case 'refused':
      return <Callout tone="danger">{text('saveRefused')}</Callout>;
    case 'failed':
      return <Callout tone="danger">{text('saveFailed')}</Callout>;
  }
}
