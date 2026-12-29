// The item picker (slice B-01-04), as on the approved dental chart (design/screens/dental-chart,
// 2026-12-28): the favourites with their keys, another group, the plan, and changing the favourites.
import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent, within } from 'storybook/test';
import { storyStates } from '../../.storybook/story-states.tsx';
import { FAVOURITES, favouritesOf, groupsOf } from '../../test/dental-chart.tsx';
import { ItemPicker } from './item-picker.tsx';

const none = () => undefined;
const PLANNED = favouritesOf(['filling', 'root_canal', 'crown', 'bridge', 'implant'], true);

const meta = {
  title: 'Components/ItemPicker',
  component: ItemPicker,
  args: {
    favourites: favouritesOf(FAVOURITES),
    groups: groupsOf(),
    onTake: none,
    onFavouriteToggle: none,
  },
  parameters: {
    docs: {
      description: {
        component:
          'What can be recorded on the chosen tooth, in groups of small pictures. `favourites` is always the first tab: the caller gives the dentist’s own, or the children’s on a milk tooth. `groups` holds only what fits the layer: in the plan nothing that is merely found. `taken` marks the item in hand while it waits for a surface. With `onFavouriteToggle` the dentist changes the favourites in place. `keysOff` when another part of the page has the keys.\n\n**Accessibility.** A named group with a tablist: the keys Left and Right move between the groups. Every item is a button; Shift with 1 to 9 takes a favourite from anywhere on the page, but not in a field or under a dialog, and `aria-keyshortcuts` announces it. A screen reader hears the item in hand, and what is among the favourites while they are changed, as pressed.',
      },
    },
  },
} satisfies Meta<typeof ItemPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The favourites, one of them in hand. */
export const Favourites: Story = { args: { taken: 'filling' } };
/** In the plan: only what can be done, striped. */
export const Plan: Story = { args: { favourites: PLANNED, groups: groupsOf(true) } };
/** No favourites left. */
export const NoFavourites: Story = { args: { favourites: favouritesOf([]) } };
/** What is seen: items without a picture show their sign. */
export const Findings: Story = {
  parameters: { matrix: false },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('tab', { name: 'المشاهدات' }));
  },
};
/** Changing the favourites. */
export const Changing: Story = {
  parameters: { matrix: false },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'غيّر المفضلة' }));
  },
};

const states = storyStates((label) => (
  <ItemPicker
    favourites={{
      id: 'mine',
      title: 'مفضلتي',
      items: favouritesOf(['caries', 'crown']).items.map((i) => ({ ...i, label })),
    }}
    groups={groupsOf()}
    onTake={none}
    keysOff
  />
));
export const LongArabicLabel = states['LongArabicLabel'];
export const MixedDirection = states['MixedDirection'];
export const Zoom200 = states['Zoom200'];
export const ReducedMotion = states['ReducedMotion'];
