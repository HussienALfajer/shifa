import type { Preview } from '@storybook/react-vite';
import '../src/styles/tailwind.css';
import { configure } from 'storybook/test';
import { withMatrix } from './matrix.tsx';

// A play function's `waitFor` and `findBy…` give up after 1 s by default: a sheet that rises while
// 67 files run at once on a CI runner takes longer. They still go on as soon as it is there.
configure({ asyncUtilTimeout: 5000 });

const preview: Preview = {
  // A docs page for every stories file: the meta's description (usage, then accessibility) and
  // every story of the component (spec 0.4 criterion 9).
  tags: ['autodocs'],
  decorators: [withMatrix],
  parameters: {
    layout: 'padded',
    // axe runs on every story; a violation fails the story in the Storybook test run.
    a11y: { test: 'error' },
    controls: { expanded: true },
  },
};

export default preview;
