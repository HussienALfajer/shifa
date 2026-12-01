// The room form (slice A-04-08 part 2; `A04Rooms` rows "Add, rename" and, on a phone, "Order" and
// "Archive"; criterion 2; gap 35): the Drawer with the name (unique in the branch after folding)
// and the kind; a rename says the booked appointments stay in the room under its new name. On a
// phone the row keeps only «تعديل», so the order arrows and «أرشفة» live here. The save answers
// `name_taken` on the name, `stale` and no connection on the form.
import {
  Button,
  Callout,
  Drawer,
  DrawerActions,
  DrawerContent,
  Input,
  Radio,
  RadioGroup,
} from '@shifa/ui';
import { useState } from 'react';
import { useBelowDesktop } from '../../auth/media.ts';
import { useShell } from '../../providers.tsx';
import { FailureNotice } from '../notices.tsx';
import { type Failure, send } from '../outcome.ts';
import { useSchedulingText } from '../text.ts';
import { createRoomBody, type Room, type RoomKind, updateRoomBody } from './room-draft.ts';

interface Props {
  branchId: string;
  branchName: string;
  timeZone: string;
  /** The room edited; null for an add. */
  editing: Room | null;
  /** On a phone, the edited room's place in the order. */
  first: boolean;
  last: boolean;
  onMove: (room: Room, by: -1 | 1) => void;
  onArchive: (room: Room) => void;
  onClose: () => void;
  onSaved: (room: Room, added: boolean) => void;
  onReload: () => void;
}

export function RoomForm(props: Props) {
  const { editing } = props;
  const text = useSchedulingText();
  const { shell } = useShell();
  const narrow = useBelowDesktop();
  const [name, setName] = useState(editing?.name ?? '');
  const [kind, setKind] = useState<RoomKind>(editing?.kind ?? 'room');
  const [missing, setMissing] = useState(false);
  const [taken, setTaken] = useState<string | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [busy, setBusy] = useState(false);
  const renamed = editing !== null && name.trim() !== '' && name.trim() !== editing.name;
  const unchanged =
    editing !== null && Object.keys(updateRoomBody(editing, name, kind)).length === 1;

  async function save() {
    if (name.trim() === '') {
      setMissing(true);
      return;
    }
    setBusy(true);
    setFailure(null);
    const result = editing
      ? await send(() =>
          shell.api.PATCH('/scheduling/rooms/{id}', {
            params: { path: { id: editing.id } },
            body: updateRoomBody(editing, name, kind),
          }),
        )
      : await send(() =>
          shell.api.POST('/scheduling/rooms', { body: createRoomBody(props.branchId, name, kind) }),
        );
    setBusy(false);
    if (result.ok) {
      props.onSaved(result.data, editing === null);
      return;
    }
    const f = result.failure;
    if (f.kind === 'refused' && f.code === 'name_taken') {
      setTaken(f.existingName ?? name.trim());
      return;
    }
    if (f.kind === 'invalid' && f.issues.some((i) => i.path.endsWith('name'))) {
      setMissing(true);
      return;
    }
    setFailure(f);
  }

  const nameError = taken
    ? text('roomNameTaken', { branch: props.branchName, name: taken })
    : missing
      ? text('requiredField')
      : undefined;
  return (
    <Drawer
      open
      side={narrow ? 'bottom' : 'end'}
      onOpenChange={(open) => {
        if (!open) props.onClose();
      }}
    >
      <DrawerContent
        data-testid="room-form"
        title={editing ? text('editNamed', { name: editing.name }) : text('roomFormAdd')}
        description={text('roomFormSub', { branch: props.branchName })}
        closeLabel={text('close')}
      >
        <div className="flex flex-col gap-4">
          {failure && (
            <FailureNotice failure={failure} onReload={props.onReload} timeZone={props.timeZone} />
          )}
          <Input
            label={text('fieldName')}
            hint={text('roomNameHint')}
            maxLength={60}
            value={name}
            error={nameError}
            onValueChange={(v) => {
              setName(v);
              setMissing(false);
              setTaken(null);
            }}
          />
          <RadioGroup
            label={text('sectionType')}
            value={kind}
            onValueChange={(v) => {
              setKind(v === 'chair' || v === 'device' ? v : 'room');
            }}
          >
            <Radio value="room" description={text('kindRoomHint')}>
              {text('kindRoom')}
            </Radio>
            <Radio value="chair">{text('kindChair')}</Radio>
            <Radio value="device" description={text('kindDeviceHint')}>
              {text('kindDevice')}
            </Radio>
          </RadioGroup>
          {renamed && (
            <Callout tone="info" icon="info" data-notice="rename-kept">
              {text('renameKept', { count: editing.futureCount })}
            </Callout>
          )}
          {editing && narrow && (
            <section className="flex flex-col gap-2" aria-label={text('roomOrderSection')}>
              <h3 className="m-0 text-heading-xs font-semibold">{text('roomOrderSection')}</h3>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  startIcon="caret-up"
                  disabled={props.first}
                  onClick={() => {
                    props.onMove(editing, -1);
                  }}
                >
                  {text('moveUp')}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  startIcon="caret-down"
                  disabled={props.last}
                  onClick={() => {
                    props.onMove(editing, 1);
                  }}
                >
                  {text('moveDown')}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  startIcon="archive"
                  onClick={() => {
                    props.onArchive(editing);
                  }}
                >
                  {text('archiveAction')}
                </Button>
              </div>
            </section>
          )}
        </div>
        <DrawerActions className="items-center">
          <span className="flex-1 text-caption text-text-muted">
            {narrow ? text('roomPhoneFoot') : editing ? text('auditFoot') : text('roomAddFoot')}
          </span>
          <Button variant="secondary" onClick={props.onClose}>
            {text('cancel')}
          </Button>
          <Button variant="primary" loading={busy} disabled={unchanged} onClick={() => void save()}>
            {editing ? text('save') : text('addAction')}
          </Button>
        </DrawerActions>
      </DrawerContent>
    </Drawer>
  );
}
