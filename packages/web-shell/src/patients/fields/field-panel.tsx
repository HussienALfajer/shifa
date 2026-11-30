// The field panel (slice A-03-10; `A03Fields` states `newText`, `newChoice`, `optionsFull`, `edit`,
// `searchFull`, `clash`, `saving`, `race`; criteria 14, 15, 37–39): the wide Drawer (from the
// bottom on a phone) with the field's name, type (fixed on edit), section; per type its lengths
// and value shape, its range, or its choices in the EditableList with how many charts hold each
// (improvement 8); the default; required, searchable (≤ 5, never for choices or yes/no, never with
// sensitive), sensitive, print; who views and who edits (a subset). Every refusal by its row.
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  Button,
  Callout,
  Drawer,
  DrawerActions,
  DrawerContent,
  Input,
  MultiCombobox,
  Select,
  Switch,
} from '@shifa/ui';
import { useState } from 'react';
import { useIsPhone } from '../../auth/media.ts';
import { errorFacts } from '../../client.ts';
import { useShell } from '../../providers.tsx';
import type { FieldDefinition, FieldDefinitions } from '../data.ts';
import { usePatientText } from '../text.ts';
import {
  createBody,
  type Draft,
  draftOf,
  emptyDraft,
  localProblems,
  PROBLEM_WORD,
  type Problem,
  problemsOf,
  updateBody,
} from './field-draft.ts';
import { canSearch, isChoice, ROLE_WORD, ROLES, TYPE_WORD, TYPES } from './field-text.ts';
import { Part, TypeParts } from './field-type-parts.tsx';

const PURGE_DAYS = 30;

export function FieldPanel({
  field,
  limits,
  onClose,
  onSaved,
  onReload,
}: {
  /** The field edited, or null for a new one. */
  field: FieldDefinition | null;
  limits: FieldDefinitions['limits'];
  onClose: () => void;
  onSaved: (saved: FieldDefinition, kind: 'added' | 'saved' | 'archived') => void;
  /** The list must be read again (a stale edit, a field gone). */
  onReload: () => void;
}) {
  const text = usePatientText();
  const { shell } = useShell();
  const phone = useIsPhone();
  const [draft, setDraft] = useState<Draft>(() => (field ? draftOf(field) : emptyDraft()));
  const [problems, setProblems] = useState<Partial<Record<string, Problem>>>({});
  const [note, setNote] = useState<'race' | 'stale' | 'failed' | 'invalid' | null>(null);
  const [searchFull, setSearchFull] = useState(false);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const edit = field !== null;
  const choice = isChoice(draft.type);
  const textType = draft.type === 'text' || draft.type === 'long_text';
  const searchType = canSearch(draft.type);
  const searchLimit =
    !(field?.searchable ?? false) && limits.searchableUsed >= limits.searchableMax;
  const clash = draft.sensitive && draft.searchable && searchType;

  const set = (patch: Partial<Draft>) => {
    setDraft((now) => ({ ...now, ...patch }));
  };
  const problem = (key: string): string | undefined => {
    const p = problems[key];
    return p === undefined ? undefined : text(PROBLEM_WORD[p]);
  };

  async function save() {
    const local = localProblems(draft);
    setProblems(local);
    setNote(null);
    setSearchFull(false);
    if (Object.keys(local).length > 0 || clash) return;
    setBusy(true);
    try {
      const answer = field
        ? await shell.api.PATCH('/patients/fields/{key}', {
            params: { path: { key: field.key } },
            body: updateBody(field, draft),
          })
        : await shell.api.POST('/patients/fields', { body: createBody(draft) });
      if (answer.data) {
        onSaved(answer.data, edit ? 'saved' : 'added');
        return;
      }
      const facts = errorFacts(answer.error);
      if (facts.code === 'limit_reached') setNote('race');
      else if (facts.code === 'searchable_limit') setSearchFull(true);
      else if (facts.code === 'stale') setNote('stale');
      else if (facts.code === 'not_found') onReload();
      else if (facts.code === 'validation_failed') {
        const details = (answer.error as { error?: { details?: { path: string; code: string }[] } })
          .error?.details;
        setProblems(problemsOf(details ?? []));
        setNote('invalid');
      } else setNote('failed');
    } catch {
      setNote('failed');
    } finally {
      setBusy(false);
    }
  }

  // A refusal whose control this type does not show is named in the panel's callout.
  const shown = new Set(['label', 'section', 'roles', 'searchable']);
  if (choice) shown.add('options');
  if (textType) {
    shown.add('minLength');
    shown.add('maxLength');
  }
  if (draft.type === 'text') shown.add('pattern');
  if (draft.type === 'number') {
    shown.add('min');
    shown.add('max');
  }
  if (textType || draft.type === 'number' || draft.type === 'phone') shown.add('default');
  const orphans = Object.entries(problems)
    .filter(([key]) => !shown.has(key))
    .map(([, p]) => (p === undefined ? '' : text(PROBLEM_WORD[p])));

  const roles = ROLES.map((r) => ({ value: r, label: text(ROLE_WORD[r]) }));
  const searchDesc = !searchType
    ? text('searchableType')
    : searchLimit || searchFull
      ? text('searchableFull', { max: limits.searchableMax })
      : text('searchableDesc', {
          used: limits.searchableUsed + (draft.searchable && !(field?.searchable ?? false) ? 1 : 0),
          max: limits.searchableMax,
        });

  const body = (
    <div className="flex flex-col gap-5">
      {note === 'race' && (
        <Callout tone="danger" title={text('fieldRaceTitle')}>
          {text('fieldRaceText')}
        </Callout>
      )}
      {note === 'stale' && (
        <Callout
          tone="warning"
          icon="clock"
          title={text('fieldStaleTitle')}
          action={
            <Button variant="secondary" size="sm" onClick={onReload}>
              {text('reloadLatest')}
            </Button>
          }
        >
          {text('fieldStaleText')}
        </Callout>
      )}
      {(note === 'failed' || note === 'invalid') && (
        <Callout tone="danger" title={text('fieldRaceTitle')}>
          {note === 'failed'
            ? text('fieldFailedText')
            : [text('fieldInvalidText'), ...orphans].join(' ')}
        </Callout>
      )}
      <Part icon="file-text" title={text('fieldSec')}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label={text('fieldLabel')}
            required
            maxLength={60}
            value={draft.label}
            onValueChange={(label) => {
              set({ label });
            }}
            error={problem('label')}
          />
          <Input
            label={text('fieldLabelEn')}
            dir="ltr"
            maxLength={60}
            hint={text('optional')}
            value={draft.labelEn}
            onValueChange={(labelEn) => {
              set({ labelEn });
            }}
          />
        </div>
        <Select
          label={text('fieldType')}
          required
          disabled={edit}
          items={TYPES.map((t) => ({ value: t, label: text(TYPE_WORD[t]) }))}
          value={draft.type}
          hint={text(edit ? 'fieldTypeHintEdit' : 'fieldTypeHintNew')}
          onValueChange={(next) => {
            const type = TYPES.find((t) => t === next);
            if (type)
              set({ type, defaultValue: '', searchable: canSearch(type) && draft.searchable });
          }}
        />
        <Input
          label={text('fieldSection')}
          required
          maxLength={40}
          value={draft.section}
          hint={text('fieldSectionHint')}
          onValueChange={(section) => {
            set({ section });
          }}
          error={problem('section')}
        />
      </Part>
      <TypeParts draft={draft} set={set} problem={problem} />
      <Part icon="gear" title={text('fieldRules')}>
        <Switch
          checked={draft.required}
          description={text('requiredDesc')}
          onCheckedChange={(required) => {
            set({ required });
          }}
        >
          {text('flagRequired')}
        </Switch>
        <Switch
          checked={searchType && draft.searchable}
          disabled={!searchType || (searchLimit && !draft.searchable)}
          description={searchDesc}
          onCheckedChange={(searchable) => {
            set({ searchable });
          }}
        >
          {text('flagSearchable')}
        </Switch>
        <Switch
          checked={draft.sensitive}
          description={text('sensitiveDesc')}
          onCheckedChange={(sensitive) => {
            set({ sensitive });
          }}
        >
          {text('sensitive')}
        </Switch>
        {(clash || problems['searchable'] === 'clash') && (
          <Callout tone="danger">{text('fieldClash')}</Callout>
        )}
        <Switch
          checked={draft.print}
          description={text('printDesc')}
          onCheckedChange={(print) => {
            set({ print });
          }}
        >
          {text('printSwitch')}
        </Switch>
      </Part>
      <Part icon="users" title={text('rolesSec')}>
        <MultiCombobox
          label={text('viewRolesLabel')}
          items={roles}
          value={draft.viewRoles}
          emptyMessage={text('noRole')}
          onValueChange={(next) => {
            const viewRoles = ROLES.filter((r) => next.includes(r));
            set({ viewRoles, editRoles: draft.editRoles.filter((r) => viewRoles.includes(r)) });
          }}
          error={problem('roles')}
        />
        <MultiCombobox
          label={text('editRolesLabel')}
          items={roles.filter((r) => draft.viewRoles.includes(r.value))}
          value={draft.editRoles}
          emptyMessage={text('noRole')}
          hint={text('editRolesHint')}
          onValueChange={(next) => {
            set({
              editRoles: ROLES.filter((r) => next.includes(r) && draft.viewRoles.includes(r)),
            });
          }}
        />
      </Part>
    </div>
  );

  const actions = (
    <>
      {field && (
        <Button
          variant="ghost"
          startIcon="archive"
          onClick={() => {
            setAsking(true);
          }}
        >
          {text('archiveField')}
        </Button>
      )}
      <span className="flex-1" />
      <Button variant="secondary" onClick={onClose}>
        {text('cancel')}
      </Button>
      <Button variant="primary" loading={busy} disabled={clash} onClick={() => void save()}>
        {text('saveField')}
      </Button>
    </>
  );

  return (
    <>
      <Drawer
        open
        side={phone ? 'bottom' : 'end'}
        size="wide"
        onOpenChange={(open) => {
          if (!open && !asking) onClose();
        }}
      >
        <DrawerContent
          data-testid="field-panel"
          title={field ? text('fieldEditTitle', { label: field.label }) : text('fieldNew')}
          description={field ? text('fieldEditSub', { key: field.key }) : text('fieldNewSub')}
          closeLabel={text('close')}
        >
          {body}
          <DrawerActions className="items-center">{actions}</DrawerActions>
        </DrawerContent>
      </Drawer>
      {asking && field && (
        <AlertDialog
          open
          onOpenChange={(open) => {
            if (!open) setAsking(false);
          }}
        >
          <AlertDialogContent
            tone="danger"
            title={text('archiveFieldAsk', { label: field.label })}
            description={text('archiveFieldText', {
              days: text('daysCount', { count: PURGE_DAYS }),
              charts: text('chartsCount', { count: field.chartCount }),
            })}
          >
            <AlertDialogCancel>{text('back')}</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              errorText={text('fieldFailedText')}
              onAction={async () => {
                const { data, response } = await shell.api.POST('/patients/fields/{key}/archive', {
                  params: { path: { key: field.key } },
                });
                if (data) {
                  setAsking(false);
                  onSaved(data, 'archived');
                  return;
                }
                if (response.status === 404) {
                  setAsking(false);
                  onReload();
                  return;
                }
                throw new Error('archive failed');
              }}
            >
              {text('archiveField')}
            </AlertDialogAction>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  );
}
