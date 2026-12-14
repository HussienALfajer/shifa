// The appointment type form (slice A-04-08 part 2; `A04Types` rows "Add, edit" and "Limits
// removed"; criteria 3, 21; gaps 30–32; improvement 34): the wide Drawer (full height on a phone)
// with the name, duration and buffer, the colour from the booking palette with its block previewed
// in light and dark, who offers it (all doctors, or some) and the rooms it may use with their
// branch. An edit that changes the length says the booked ones keep theirs (gap 30); one that
// removes a doctor or a room asks the preview which bookings no longer fit (gap 31). The save
// answers `name_taken` on the name, a 400 on its field, `stale` and no connection on the form.
import {
  Button,
  Callout,
  Drawer,
  DrawerActions,
  DrawerContent,
  Input,
  MultiCombobox,
  NumberInput,
  Radio,
  RadioGroup,
  SwatchPicker,
  useTheme,
} from '@shifa/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useBelowDesktop } from '../../auth/media.ts';
import { TypeService } from '../../billing/type-service.tsx';
import { useShell } from '../../providers.tsx';
import { schedulingKey } from '../data.ts';
import { FailureNotice } from '../notices.tsx';
import { type Failure, send } from '../outcome.ts';
import { type AppointmentType, type Choice, useTypeChoices } from '../setup-data.ts';
import { useSchedulingText } from '../text.ts';
import { TypeBlock } from './type-card.tsx';
import {
  checkTypeDraft,
  createTypeBody,
  lengthChanged,
  limitsRemoved,
  newTypeDraft,
  type TypeDraft,
  type TypeField,
  typeDraftOf,
  typeFieldOf,
  updateTypeBody,
} from './type-draft.ts';

interface Props {
  tenantId: string;
  branchIds: readonly string[];
  branchNames: ReadonlyMap<string, string>;
  /** The member's branch zone, for the time of someone else's change. */
  timeZone: string;
  /** The type edited; null for an add. */
  editing: AppointmentType | null;
  /** How many active types use each colour (the swatches' counts). */
  colourCounts: Partial<Record<AppointmentType['colour'], number>>;
  onClose: () => void;
  onSaved: (saved: AppointmentType, added: boolean) => void;
  onReload: () => void;
}

/** The choices with what the edited type holds, so a chip always has its name. */
function withHeld(choices: Choice[], ids: readonly string[], names: readonly string[]): Choice[] {
  const known = new Set(choices.map((c) => c.id));
  const held = ids.flatMap((id, i) => (known.has(id) ? [] : [{ id, name: names[i] ?? id }]));
  return [...choices, ...held];
}

export function TypeForm(props: Props) {
  const { tenantId, editing } = props;
  const text = useSchedulingText();
  const { shell } = useShell();
  const narrow = useBelowDesktop();
  const theme = useTheme();
  const [draft, setDraft] = useState<TypeDraft>(() =>
    editing ? typeDraftOf(editing) : newTypeDraft(),
  );
  const [fields, setFields] = useState<Map<TypeField, string>>(new Map());
  const [taken, setTaken] = useState<string | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [busy, setBusy] = useState(false);
  const choices = useTypeChoices(tenantId, props.branchIds, true);
  const change = (part: Partial<TypeDraft>) => {
    setDraft((d) => ({ ...d, ...part }));
    setFields(new Map());
    if ('name' in part) setTaken(null);
  };
  const removed = editing ? limitsRemoved(draft, editing) : null;
  const limits = useQuery({
    queryKey: [...schedulingKey(tenantId), 'type-preview', editing?.id ?? '', removed],
    queryFn: async () => {
      const { data } = await shell.api.POST('/scheduling/appointment-types/{id}/preview', {
        params: { path: { id: editing?.id ?? '' } },
        body: removed ?? { doctorIds: null, roomIds: [] },
      });
      if (!data) throw new Error('the type preview failed');
      return data;
    },
    enabled: removed !== null,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const body = editing ? updateTypeBody(draft, editing) : null;
  const unchanged = body !== null && Object.keys(body).length === 1;

  async function save() {
    const found = checkTypeDraft(draft);
    setFields(found);
    if (found.size > 0) return;
    setBusy(true);
    setFailure(null);
    const result = editing
      ? await send(() =>
          shell.api.PATCH('/scheduling/appointment-types/{id}', {
            params: { path: { id: editing.id } },
            body: updateTypeBody(draft, editing),
          }),
        )
      : await send(() =>
          shell.api.POST('/scheduling/appointment-types', { body: createTypeBody(draft) }),
        );
    setBusy(false);
    if (result.ok) {
      props.onSaved(result.data, editing === null);
      return;
    }
    const f = result.failure;
    if (f.kind === 'invalid') {
      const map = new Map<TypeField, string>();
      for (const issue of f.issues) {
        const at = typeFieldOf(issue.path);
        if (at) map.set(at, issue.reason ?? 'range');
      }
      setFields(map);
      if (map.size === 0) setFailure(f);
      return;
    }
    if (f.kind === 'refused' && f.code === 'name_taken') {
      setTaken(f.existingName ?? draft.name.trim());
      return;
    }
    setFailure(f);
  }

  const err = (f: TypeField) => {
    const reason = fields.get(f);
    if (!reason) return undefined;
    if (f === 'doctorIds') return text('doctorsRequired');
    if (reason === 'required') return text('requiredField');
    if (f === 'durationMinutes') return text('rangeMinutes', { min: 5, max: 240 });
    if (f === 'bufferMinutes') return text('rangeMinutes', { min: 0, max: 60 });
    return text('rangeError');
  };
  const doctors = withHeld(choices.doctors, editing?.doctorIds ?? [], editing?.doctorNames ?? []);
  const rooms = withHeld(choices.rooms, editing?.roomIds ?? [], editing?.roomNames ?? []).map(
    (r) => {
      const branch = props.branchNames.get(
        r.branchId ?? editing?.roomBranchIds[editing.roomIds.indexOf(r.id)] ?? '',
      );
      return {
        value: r.id,
        label: props.branchNames.size > 1 && branch ? `${r.name} · ${branch}` : r.name,
      };
    },
  );
  const preview = limits.data;
  const block = (
    <TypeBlock
      text={text}
      name={draft.name}
      colour={draft.colour}
      duration={draft.durationMinutes ?? 0}
      buffer={draft.bufferMinutes ?? 0}
    />
  );
  const section = 'flex flex-col gap-3 border-b border-border-default pb-4 last:border-b-0';
  return (
    <Drawer
      open
      side={narrow ? 'bottom' : 'end'}
      size="wide"
      onOpenChange={(open) => {
        if (!open) props.onClose();
      }}
    >
      <DrawerContent
        data-testid="type-form"
        title={editing ? text('editNamed', { name: editing.name }) : text('typeFormAdd')}
        description={text('typeFormSub')}
        closeLabel={text('close')}
      >
        <div className="flex flex-col gap-4">
          {failure && (
            <FailureNotice failure={failure} onReload={props.onReload} timeZone={props.timeZone} />
          )}
          <section className={section} aria-label={text('sectionType')}>
            <h3 className="m-0 text-heading-xs font-semibold">{text('sectionType')}</h3>
            <Input
              label={text('fieldName')}
              hint={text('fieldNameHint')}
              maxLength={60}
              value={draft.name}
              error={taken !== null ? text('typeNameTaken', { name: taken }) : err('name')}
              onValueChange={(v) => {
                change({ name: v });
              }}
            />
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <NumberInput
                label={text('fieldDuration')}
                unit={text('minutesUnit')}
                hint={text('fieldDurationHint', { min: 5, max: 240 })}
                min={5}
                max={240}
                step={5}
                decrementLabel={text('lessDuration')}
                incrementLabel={text('moreDuration')}
                value={draft.durationMinutes}
                error={err('durationMinutes')}
                onValueChange={(v) => {
                  change({ durationMinutes: v });
                }}
              />
              <NumberInput
                label={text('fieldBuffer')}
                unit={text('minutesUnit')}
                hint={text('fieldBufferHint')}
                min={0}
                max={60}
                step={5}
                decrementLabel={text('lessBuffer')}
                incrementLabel={text('moreBuffer')}
                value={draft.bufferMinutes}
                error={err('bufferMinutes')}
                onValueChange={(v) => {
                  change({ bufferMinutes: v });
                }}
              />
            </div>
            {editing && lengthChanged(draft, editing) && (
              <Callout tone="info" icon="info" data-notice="length-kept">
                {text('durationKept', { count: editing.futureCount })}
              </Callout>
            )}
            {editing && <TypeService tenantId={tenantId} serviceId={editing.defaultServiceId} />}
          </section>
          <section className={section} aria-label={text('sectionColour')}>
            <h3 className="m-0 text-heading-xs font-semibold">{text('sectionColour')}</h3>
            <SwatchPicker
              label={text('colourLabel')}
              hint={text('colourHint')}
              value={draft.colour}
              counts={props.colourCounts}
              onValueChange={(colour) => {
                change({ colour });
              }}
            />
            <div
              className="grid grid-cols-1 gap-3 sm:grid-cols-2"
              aria-label={text('previewLabel')}
            >
              {theme === 'light' ? (
                <>
                  <div className="flex flex-col gap-1">
                    <span className="text-caption text-text-muted">{text('previewLight')}</span>
                    {block}
                  </div>
                  <div
                    data-theme="dark"
                    className="flex flex-col gap-1 rounded-control bg-bg-app p-2"
                  >
                    <span className="text-caption text-text-muted">{text('previewDark')}</span>
                    {block}
                  </div>
                </>
              ) : (
                <div className="flex flex-col gap-1">
                  <span className="text-caption text-text-muted">{text('previewDark')}</span>
                  {block}
                </div>
              )}
            </div>
          </section>
          <section className={section} aria-label={text('sectionWho')}>
            <h3 className="m-0 text-heading-xs font-semibold">{text('sectionWho')}</h3>
            <RadioGroup
              label={text('doctorsMode')}
              value={draft.allDoctors ? 'all' : 'some'}
              onValueChange={(v) => {
                change({ allDoctors: v === 'all' });
              }}
            >
              <Radio value="all" description={text('doctorsAllHint')}>
                {text('allDoctorsFilter')}
              </Radio>
              <Radio value="some">{text('doctorsSome')}</Radio>
            </RadioGroup>
            {!draft.allDoctors && (
              <MultiCombobox
                label={text('doctorsPick')}
                placeholder={text('doctorsPickHolder')}
                emptyMessage={text('noMatch')}
                items={doctors.map((d) => ({ value: d.id, label: d.name }))}
                value={draft.doctorIds}
                error={err('doctorIds')}
                onValueChange={(ids) => {
                  change({ doctorIds: ids });
                }}
              />
            )}
            <MultiCombobox
              label={text('roomsPick')}
              placeholder={text('roomsPickHolder')}
              hint={text('roomsPickHint')}
              emptyMessage={text('noMatch')}
              items={rooms}
              value={draft.roomIds}
              onValueChange={(ids) => {
                change({ roomIds: ids });
              }}
            />
            {removed !== null && preview !== undefined && preview.affectedCount > 0 && (
              <Callout
                tone="warning"
                icon="warning"
                data-notice="limits"
                title={text('limitsTitle', { count: preview.affectedCount })}
              >
                <span className="flex flex-col gap-1">
                  {[...preview.byDoctor, ...preview.byRoom].map((x) => (
                    <span key={'memberId' in x ? x.memberId : x.roomId}>
                      {text('limitsLine', { name: x.name, count: x.count })}
                    </span>
                  ))}
                  <span>{text('limitsText')}</span>
                </span>
              </Callout>
            )}
          </section>
        </div>
        <DrawerActions className="items-center">
          <span className="flex-1 text-caption text-text-muted">
            {editing ? text('auditFoot') : text('typeAddFoot')}
          </span>
          <Button variant="secondary" onClick={props.onClose}>
            {text('cancel')}
          </Button>
          <Button variant="primary" loading={busy} disabled={unchanged} onClick={() => void save()}>
            {editing ? text('save') : text('saveType')}
          </Button>
        </DrawerActions>
      </DrawerContent>
    </Drawer>
  );
}
