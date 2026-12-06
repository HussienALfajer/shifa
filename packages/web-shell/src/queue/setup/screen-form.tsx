// What a screen is called and what it shows (slice A-05-15; drawing `A05Screens`, step 1 and
// «إعادة التسمية»): the name (1–40 letters, unique in the branch: 409 `name_taken`), doctors or
// rooms, and which of them (1–8; more than 4 alternate on the TV every 10 s, G18). A new screen
// starts with every doctor of the branch chosen; switching to rooms chooses every room.
import { Input, MultiCombobox, Radio, RadioGroup } from '@shifa/ui';
import { type ScreenChoice, SETUP_LIMITS, type ShowBy } from './setup-data.ts';
import { useSetupText } from './text.ts';

export interface Pickable {
  doctors: readonly { id: string; name: string }[];
  rooms: readonly { id: string; name: string }[];
}

/** Every doctor (or room) of the branch, up to the screen's limit. */
export const allOf = (pick: Pickable, showBy: ShowBy): string[] =>
  (showBy === 'doctor' ? pick.doctors : pick.rooms)
    .slice(0, SETUP_LIMITS.itemsMax)
    .map((item) => item.id);

/** The first problem of a choice, or null. */
export function choiceProblem(choice: ScreenChoice): 'name' | 'items' | 'tooMany' | null {
  if (choice.name.trim() === '') return 'name';
  if (choice.ids.length === 0) return 'items';
  if (choice.ids.length > SETUP_LIMITS.itemsMax) return 'tooMany';
  return null;
}

export function ScreenForm({
  choice,
  pick,
  onChange,
  nameError,
  itemsError,
}: {
  choice: ScreenChoice;
  pick: Pickable;
  onChange: (choice: ScreenChoice) => void;
  nameError?: string | undefined;
  itemsError?: string | undefined;
}) {
  const text = useSetupText();
  const items = (choice.showBy === 'doctor' ? pick.doctors : pick.rooms).map((item) => ({
    value: item.id,
    label: item.name,
  }));
  return (
    <div className="flex flex-col gap-4">
      <Input
        label={text('screenName')}
        required
        value={choice.name}
        error={nameError}
        onValueChange={(name) => {
          onChange({ ...choice, name: name.slice(0, SETUP_LIMITS.nameMax) });
        }}
      />
      <RadioGroup
        label={text('showBy')}
        orientation="horizontal"
        value={choice.showBy}
        onValueChange={(value) => {
          const showBy: ShowBy = value === 'room' ? 'room' : 'doctor';
          if (showBy !== choice.showBy) onChange({ ...choice, showBy, ids: allOf(pick, showBy) });
        }}
      >
        <Radio value="doctor">{text('showDoctors')}</Radio>
        <Radio value="room">{text('showRooms')}</Radio>
      </RadioGroup>
      <MultiCombobox
        key={choice.showBy}
        label={choice.showBy === 'doctor' ? text('doctors') : text('rooms')}
        items={items}
        value={choice.ids}
        emptyMessage={choice.showBy === 'doctor' ? text('noDoctorMatch') : text('noRoomMatch')}
        hint={text('itemsHint', { max: SETUP_LIMITS.itemsMax, page: SETUP_LIMITS.perPage })}
        error={itemsError}
        onValueChange={(ids) => {
          onChange({ ...choice, ids });
        }}
      />
    </div>
  );
}
